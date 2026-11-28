"""Tests for Gemini advice generation and the rule-based fallback."""

import pytest
from pydantic import ValidationError

from app.config import Settings
from app.models import (
    Advice,
    AnalyzeRequest,
    CookingFuel,
    ImpactJustification,
    Persona,
    RoutineSlot,
    RoutineSwap,
)
from app.naqi import AqiCategory, classify_pm25
from app.prompts import build_advice_prompt
from app.services.aqi_providers import AqiReading
from app.services.gemini import (
    AdviceResult,
    build_rule_based_advice,
    generate_advice,
)


def make_settings(**overrides: object) -> Settings:
    values: dict[str, object] = {
        "gemini_api_key": "test-gemini-key",
        "gemini_model": "gemini-2.5-flash",
    }
    values.update(overrides)
    return Settings(_env_file=None, **values)  # type: ignore[arg-type]


def sample_request(**overrides: object) -> AnalyzeRequest:
    payload: dict[str, object] = {
        "city": "Delhi",
        "lat": 28.6139,
        "lon": 77.2090,
        "persona": Persona.student,
        "has_purifier": True,
        "cooking_fuel": CookingFuel.lpg,
        "sensitive_group": False,
    }
    payload.update(overrides)
    return AnalyzeRequest(**payload)  # type: ignore[arg-type]


def sample_reading(pm25: float = 187.4) -> AqiReading:
    return AqiReading(
        pm25=pm25,
        station="Anand Vihar, Delhi - DPCC",
        timestamp="2026-11-29T06:00:00Z",
        source="OpenAQ v3",
        source_url="https://explore.openaq.org/locations/8118",
    )


def sample_advice() -> Advice:
    return Advice(
        summary="Very Poor air quality; limit outdoor exposure.",
        outdoor_recommendations=["Avoid outdoor exercise.", "Wear an N95 outdoors."],
        indoor_hacks=["Run the purifier.", "Keep windows closed."],
        routine_planner=[
            RoutineSwap(
                time_of_day=RoutineSlot.morning,
                original="Morning walk",
                swap="Indoor workout",
                reason="High PM2.5",
            ),
            RoutineSwap(
                time_of_day=RoutineSlot.midday,
                original="Outdoor lunch",
                swap="Lunch indoors",
                reason="High PM2.5",
            ),
            RoutineSwap(
                time_of_day=RoutineSlot.evening,
                original="Evening walk",
                swap="Skip the walk",
                reason="High PM2.5",
            ),
        ],
        impact_justifications=[
            ImpactJustification(
                recommendation="Wear an N95 outdoors",
                why="Filters fine PM2.5 particles.",
            )
        ],
    )


class FakeResponse:
    def __init__(self, parsed: object | None = None, text: str = "") -> None:
        self.parsed = parsed
        self.text = text


class FakeModels:
    def __init__(self, response: FakeResponse | None = None, exc: Exception | None = None) -> None:
        self.response = response
        self.exc = exc
        self.calls: list[dict[str, object]] = []

    async def generate_content(self, **kwargs: object) -> FakeResponse:
        self.calls.append(kwargs)
        if self.exc is not None:
            raise self.exc
        assert self.response is not None
        return self.response


class FakeAio:
    def __init__(self, models: FakeModels) -> None:
        self.models = models


class FakeClient:
    def __init__(self, response: FakeResponse | None = None, exc: Exception | None = None) -> None:
        self.models = FakeModels(response=response, exc=exc)
        self.aio = FakeAio(self.models)


async def test_missing_api_key_uses_rule_based_fallback() -> None:
    client = FakeClient(exc=AssertionError("Gemini must not be called without a key"))

    result = await generate_advice(
        sample_request(),
        sample_reading(),
        classify_pm25(187.4),
        settings=make_settings(gemini_api_key=None),
        client=client,
    )

    assert result.generated_by == "rule-based"
    assert result.fallback_reason == "GEMINI_API_KEY is not configured"
    assert len(result.advice.routine_planner) == 3
    assert client.models.calls == []


async def test_gemini_success_uses_json_schema() -> None:
    expected = sample_advice()
    client = FakeClient(response=FakeResponse(parsed=expected))

    result = await generate_advice(
        sample_request(),
        sample_reading(),
        classify_pm25(187.4),
        settings=make_settings(),
        client=client,
    )

    assert result.generated_by == "gemini"
    assert result.advice == expected
    call = client.models.calls[0]
    assert call["model"] == "gemini-2.5-flash"
    config = call["config"]
    assert config.response_mime_type == "application/json"  # type: ignore[attr-defined]
    assert config.response_schema is Advice  # type: ignore[attr-defined]
    assert "Delhi" in str(call["contents"])


async def test_gemini_failure_falls_back_to_rules() -> None:
    client = FakeClient(exc=RuntimeError("upstream exploded"))

    result = await generate_advice(
        sample_request(),
        sample_reading(),
        classify_pm25(187.4),
        settings=make_settings(),
        client=client,
    )

    assert result.generated_by == "rule-based"
    assert result.fallback_reason == "RuntimeError"
    assert result.advice.summary.startswith("Very Poor")


async def test_gemini_unparsed_text_is_validated() -> None:
    expected = sample_advice()
    client = FakeClient(
        response=FakeResponse(parsed=None, text=expected.model_dump_json())
    )

    result = await generate_advice(
        sample_request(),
        sample_reading(),
        classify_pm25(187.4),
        settings=make_settings(),
        client=client,
    )

    assert result.generated_by == "gemini"
    assert result.advice == expected


async def test_gemini_invalid_text_falls_back() -> None:
    client = FakeClient(response=FakeResponse(parsed=None, text="not json"))

    result = await generate_advice(
        sample_request(),
        sample_reading(),
        classify_pm25(187.4),
        settings=make_settings(),
        client=client,
    )

    assert result.generated_by == "rule-based"
    assert result.fallback_reason is not None
    assert result.fallback_reason.startswith("ValidationError")


async def test_gemini_dict_parsed_is_coerced() -> None:
    expected = sample_advice()
    client = FakeClient(response=FakeResponse(parsed=expected.model_dump()))

    result = await generate_advice(
        sample_request(),
        sample_reading(),
        classify_pm25(187.4),
        settings=make_settings(),
        client=client,
    )

    assert isinstance(result.advice, Advice)
    assert result.advice.summary == expected.summary


def test_rule_based_advice_has_all_slots_and_lists() -> None:
    advice = build_rule_based_advice(
        sample_request(), sample_reading(), classify_pm25(187.4)
    )

    assert isinstance(advice, Advice)
    assert {item.time_of_day for item in advice.routine_planner} == set(RoutineSlot)
    assert advice.outdoor_recommendations
    assert advice.indoor_hacks
    assert advice.impact_justifications


def test_rule_based_advice_mentions_solid_fuel_and_sensitive_group() -> None:
    advice = build_rule_based_advice(
        sample_request(
            cooking_fuel=CookingFuel.wood,
            sensitive_group=True,
            has_purifier=False,
        ),
        sample_reading(),
        classify_pm25(187.4),
    )

    text = " ".join(
        [
            advice.summary,
            *advice.outdoor_recommendations,
            *advice.indoor_hacks,
            *(item.why for item in advice.impact_justifications),
        ]
    ).lower()

    assert "wood" in text
    assert "sensitive group" in text
    assert "purifier" in text


def test_rule_based_good_air_allows_normal_outdoors() -> None:
    advice = build_rule_based_advice(
        sample_request(),
        sample_reading(pm25=20.0),
        classify_pm25(20.0),
    )

    text = " ".join(advice.outdoor_recommendations).lower()

    assert "good" in text
    assert "safe" in text


@pytest.mark.parametrize(
    ("pm25", "expected_category"),
    [
        (20.0, AqiCategory.good),
        (45.0, AqiCategory.satisfactory),
        (75.0, AqiCategory.moderate),
        (105.0, AqiCategory.poor),
        (187.4, AqiCategory.very_poor),
        (400.0, AqiCategory.severe),
    ],
)
def test_rule_based_summary_tracks_category(
    pm25: float, expected_category: AqiCategory
) -> None:
    advice = build_rule_based_advice(
        sample_request(), sample_reading(pm25), classify_pm25(pm25)
    )

    assert expected_category.value in advice.summary


def _schema_keys(node: object) -> list[str]:
    keys: list[str] = []
    if isinstance(node, dict):
        for key, value in node.items():
            keys.append(key)
            keys.extend(_schema_keys(value))
    elif isinstance(node, list):
        for item in node:
            keys.extend(_schema_keys(item))
    return keys


def test_advice_json_schema_is_gemini_compatible() -> None:
    keys = _schema_keys(Advice.model_json_schema())

    assert "additionalProperties" not in keys
    assert "additional_properties" not in keys


def test_advice_requires_exactly_three_routine_slots() -> None:
    payload = sample_advice().model_dump()
    payload["routine_planner"] = payload["routine_planner"][:2]

    with pytest.raises(ValidationError):
        Advice(**payload)


def test_advice_rejects_duplicate_routine_slots() -> None:
    payload = sample_advice().model_dump()
    payload["routine_planner"] = [
        payload["routine_planner"][0],
        payload["routine_planner"][0],
        payload["routine_planner"][2],
    ]

    with pytest.raises(ValidationError):
        Advice(**payload)


def test_prompt_contains_live_data_and_profile() -> None:
    prompt = build_advice_prompt(
        sample_request(persona=Persona.fitness_enthusiast, sensitive_group=True),
        sample_reading(),
        classify_pm25(187.4),
    )

    assert "Delhi" in prompt
    assert "187.4" in prompt
    assert "Very Poor" in prompt
    assert "fitness_enthusiast" in prompt
    assert "sensitive group" in prompt.lower()
    for slot in ("Morning", "Midday", "Evening"):
        assert slot in prompt


def test_advice_result_is_immutable() -> None:
    result = AdviceResult(advice=sample_advice(), generated_by="rule-based")

    with pytest.raises(Exception):
        result.generated_by = "gemini"  # type: ignore[misc]
