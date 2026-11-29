"""Tests for the 900-second AQI and LLM advice caches."""

import time
from typing import Any
from types import SimpleNamespace

import pytest

from app import llm_service
from app.config import Settings
from app.models import SmogReport
from app.services import aqi_providers
from app.services.aqi_providers import (
    AllProvidersFailedError,
    AqiFetchResult,
    AqiReading,
    ProviderAttempt,
)


def make_aqi_settings(**overrides: Any) -> Settings:
    values = {
        "openaq_api_key": "test-openaq-key",
        "waqi_token": "test-waqi-token",
        "request_timeout_seconds": 5.0,
    }
    values.update(overrides)
    return Settings(_env_file=None, **values)  # type: ignore[arg-type]


def sample_reading() -> AqiReading:
    return AqiReading(
        pm25=187.4,
        station="Anand Vihar, Delhi - DPCC",
        timestamp="2026-11-29T06:00:00Z",
        source="OpenAQ v3",
        source_url="https://explore.openaq.org/locations/8118",
    )


@pytest.mark.asyncio
async def test_aqi_cache_hit_skips_http_calls(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[tuple[float, float]] = []

    async def fake_fetch(
        lat: float,
        lon: float,
        *,
        settings: Settings | None = None,
        client: Any = None,
    ) -> AqiFetchResult:
        calls.append((lat, lon))
        return AqiFetchResult(
            reading=sample_reading(),
            attempts=[ProviderAttempt("openaq", "ok")],
            fallback_used=False,
        )

    monkeypatch.setattr(aqi_providers, "fetch_air_quality", fake_fetch)

    first = await aqi_providers.fetch_aqi_with_fallback(
        "Delhi", 28.6, 77.2, settings=make_aqi_settings()
    )
    second = await aqi_providers.fetch_aqi_with_fallback(
        "Delhi", 28.6, 77.2, settings=make_aqi_settings()
    )

    assert first.cached is False
    assert second.cached is True
    assert second.reading == first.reading
    assert calls == [(28.6, 77.2)]


@pytest.mark.asyncio
async def test_aqi_failed_result_is_not_cached(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[int] = []

    async def fake_fetch(
        lat: float,
        lon: float,
        *,
        settings: Settings | None = None,
        client: Any = None,
    ) -> AqiFetchResult:
        calls.append(1)
        raise AllProvidersFailedError([ProviderAttempt("openaq", "failed", "HTTP 500")])

    monkeypatch.setattr(aqi_providers, "fetch_air_quality", fake_fetch)

    with pytest.raises(AllProvidersFailedError):
        await aqi_providers.fetch_aqi_with_fallback("Delhi", 28.6, 77.2)
    with pytest.raises(AllProvidersFailedError):
        await aqi_providers.fetch_aqi_with_fallback("Delhi", 28.6, 77.2)

    assert len(calls) == 2


@pytest.mark.asyncio
async def test_aqi_cache_expires(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[int] = []
    current_time = {"value": 1000.0}

    async def fake_fetch(
        lat: float,
        lon: float,
        *,
        settings: Settings | None = None,
        client: Any = None,
    ) -> AqiFetchResult:
        calls.append(1)
        return AqiFetchResult(
            reading=sample_reading(),
            attempts=[ProviderAttempt("openaq", "ok")],
            fallback_used=False,
        )

    monkeypatch.setattr(aqi_providers, "fetch_air_quality", fake_fetch)
    monkeypatch.setattr(aqi_providers.time, "monotonic", lambda: current_time["value"])

    first = await aqi_providers.fetch_aqi_with_fallback("Delhi", 28.6, 77.2)
    second = await aqi_providers.fetch_aqi_with_fallback("Delhi", 28.6, 77.2)

    assert first.cached is False
    assert second.cached is True
    assert len(calls) == 1

    current_time["value"] = 1901.0
    third = await aqi_providers.fetch_aqi_with_fallback("Delhi", 28.6, 77.2)
    assert third.cached is False
    assert len(calls) == 2


def make_llm_settings(**overrides: Any) -> Settings:
    values = {
        "groq_api_key": "groq-key",
        "openrouter_api_key": "openrouter-key",
        "llm_timeout_seconds": 20.0,
    }
    values.update(overrides)
    return Settings(**values)


class FakeStatusError(Exception):
    def __init__(self, status_code: int):
        self.status_code = status_code
        super().__init__(f"HTTP {status_code}")


class FakeCompletions:
    def __init__(self, *, content: str | None = None, error: Exception | None = None):
        self.content = content
        self.error = error
        self.calls: list[dict[str, Any]] = []

    def create(self, **kwargs: Any) -> Any:
        self.calls.append(kwargs)
        if self.error is not None:
            raise self.error
        from types import SimpleNamespace

        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=self.content))]
        )


class FakeClient:
    def __init__(self, *, content: str | None = None, error: Exception | None = None):
        self.completions = FakeCompletions(content=content, error=error)
        self.chat = SimpleNamespace(completions=self.completions)


def sample_report() -> SmogReport:
    from app.models import ImpactJustification, RoutineSlot, RoutineSwap

    return SmogReport(
        summary="Very Poor air quality; limit outdoor exposure.",
        outdoor_recommendations=["Avoid outdoor exercise.", "Wear an N95 outdoors."],
        indoor_hacks=["Run the purifier.", "Keep windows closed."],
        routine_planner=[
            RoutineSwap(time_of_day=RoutineSlot.morning, original="Morning walk", swap="Indoor workout", reason="High PM2.5"),
            RoutineSwap(time_of_day=RoutineSlot.midday, original="Outdoor lunch", swap="Lunch indoors", reason="High PM2.5"),
            RoutineSwap(time_of_day=RoutineSlot.evening, original="Evening walk", swap="Skip the walk", reason="High PM2.5"),
        ],
        impact_justifications=[ImpactJustification(recommendation="Wear an N95 outdoors", why="Filters fine PM2.5 particles.")],
    )


def test_llm_cache_hit_skips_provider_calls() -> None:
    report = sample_report()
    groq = FakeClient(content=report.model_dump_json())
    openrouter = FakeClient(error=AssertionError("fallback must not be called"))
    settings = make_llm_settings()
    profile = {
        "city": "Delhi",
        "aqi_category": "Very Poor",
        "persona": "daily_commuter",
        "outdoor_window": "morning",
        "has_purifier": True,
        "cooking_fuel": "lpg",
        "cross_ventilation": False,
        "sensitive_group": False,
    }

    first = llm_service.generate_smog_report_detailed(
        "prompt", settings=settings, clients={"groq": groq, "openrouter": openrouter}, **profile
    )
    second = llm_service.generate_smog_report_detailed(
        "prompt", settings=settings, clients={"groq": groq, "openrouter": openrouter}, **profile
    )

    assert first[1] == "groq"
    assert first[3] is False
    assert second[1] == "groq"
    assert second[3] is True
    assert second[0] == report
    assert len(groq.completions.calls) == 1
    assert openrouter.completions.calls == []


def test_llm_failed_result_is_not_cached() -> None:
    groq = FakeClient(error=FakeStatusError(503))
    openrouter = FakeClient(error=FakeStatusError(500))
    settings = make_llm_settings()
    profile = {
        "city": "Delhi",
        "aqi_category": "Very Poor",
        "persona": "daily_commuter",
        "outdoor_window": "morning",
        "has_purifier": True,
        "cooking_fuel": "lpg",
        "cross_ventilation": False,
        "sensitive_group": False,
    }

    with pytest.raises(llm_service.AllLLMProvidersFailedError):
        llm_service.generate_smog_report_detailed(
            "prompt", settings=settings, clients={"groq": groq, "openrouter": openrouter}, **profile
        )
    with pytest.raises(llm_service.AllLLMProvidersFailedError):
        llm_service.generate_smog_report_detailed(
            "prompt", settings=settings, clients={"groq": groq, "openrouter": openrouter}, **profile
        )

    assert len(groq.completions.calls) == 4
    assert len(openrouter.completions.calls) == 2


def test_llm_cache_expires(monkeypatch: pytest.MonkeyPatch) -> None:
    report = sample_report()
    groq = FakeClient(content=report.model_dump_json())
    openrouter = FakeClient(error=AssertionError("fallback must not be called"))
    settings = make_llm_settings()
    profile = {
        "city": "Delhi",
        "aqi_category": "Very Poor",
        "persona": "daily_commuter",
        "outdoor_window": "morning",
        "has_purifier": True,
        "cooking_fuel": "lpg",
        "cross_ventilation": False,
        "sensitive_group": False,
    }
    current_time = {"value": 1000.0}
    monkeypatch.setattr(llm_service.time, "monotonic", lambda: current_time["value"])

    first = llm_service.generate_smog_report_detailed(
        "prompt", settings=settings, clients={"groq": groq, "openrouter": openrouter}, **profile
    )
    second = llm_service.generate_smog_report_detailed(
        "prompt", settings=settings, clients={"groq": groq, "openrouter": openrouter}, **profile
    )

    assert first[3] is False
    assert second[3] is True
    assert len(groq.completions.calls) == 1

    current_time["value"] = 1901.0
    third = llm_service.generate_smog_report_detailed(
        "prompt", settings=settings, clients={"groq": groq, "openrouter": openrouter}, **profile
    )
    assert third[3] is False
    assert len(groq.completions.calls) == 2


def test_llm_cache_varies_by_profile() -> None:
    report = sample_report()
    groq = FakeClient(content=report.model_dump_json())
    openrouter = FakeClient(error=AssertionError("fallback must not be called"))
    settings = make_llm_settings()
    base_profile = {
        "city": "Delhi",
        "aqi_category": "Very Poor",
        "persona": "daily_commuter",
        "outdoor_window": "morning",
        "has_purifier": True,
        "cooking_fuel": "lpg",
        "cross_ventilation": False,
        "sensitive_group": False,
    }

    llm_service.generate_smog_report_detailed(
        "prompt", settings=settings, clients={"groq": groq, "openrouter": openrouter}, **base_profile
    )
    llm_service.generate_smog_report_detailed(
        "prompt", settings=settings, clients={"groq": groq, "openrouter": openrouter}, **{**base_profile, "city": "Mumbai"}
    )

    assert len(groq.completions.calls) == 2