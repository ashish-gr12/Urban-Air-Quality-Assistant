"""Integration tests for POST /api/analyze."""

import pytest
from fastapi.testclient import TestClient

from app.models import (
    Advice,
    ImpactJustification,
    RoutineSlot,
    RoutineSwap,
)
from app.services import aqi_providers, gemini
from app.services.aqi_providers import (
    AllProvidersFailedError,
    AqiFetchResult,
    AqiReading,
    ProviderAttempt,
)
from app.services.gemini import AdviceResult

PAYLOAD = {
    "city": "Delhi",
    "lat": 28.6139,
    "lon": 77.2090,
    "persona": "student",
    "has_purifier": True,
    "cooking_fuel": "lpg",
    "sensitive_group": False,
}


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


def patch_fetch(
    monkeypatch: pytest.MonkeyPatch,
    *,
    reading: AqiReading | None = None,
    attempts: list[ProviderAttempt] | None = None,
    fallback_used: bool = False,
    error: Exception | None = None,
) -> None:
    resolved_reading = reading or sample_reading()

    async def fake_fetch(*args: object, **kwargs: object) -> AqiFetchResult:
        if error is not None:
            raise error
        return AqiFetchResult(
            reading=resolved_reading,
            attempts=attempts or [ProviderAttempt("openaq", "ok")],
            fallback_used=fallback_used,
        )

    monkeypatch.setattr(aqi_providers, "fetch_air_quality", fake_fetch)


def patch_advice(
    monkeypatch: pytest.MonkeyPatch,
    *,
    advice: Advice | None = None,
    generated_by: str = "gemini",
    fallback_reason: str | None = None,
) -> None:
    result = AdviceResult(
        advice=advice or sample_advice(),
        generated_by=generated_by,
        fallback_reason=fallback_reason,
    )

    async def fake_generate(*args: object, **kwargs: object) -> AdviceResult:
        return result

    monkeypatch.setattr(gemini, "generate_advice", fake_generate)


def test_analyze_happy_path(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    patch_fetch(monkeypatch)
    patch_advice(monkeypatch)

    response = client.post("/api/analyze", json=PAYLOAD)

    assert response.status_code == 200
    body = response.json()

    assert body["location"] == {"city": "Delhi", "lat": 28.6139, "lon": 77.209}
    assert body["aqi"]["pm25"] == 187.4
    assert body["aqi"]["naqi"] == 352
    assert body["aqi"]["category"] == "Very Poor"
    assert body["aqi"]["station"] == "Anand Vihar, Delhi - DPCC"
    assert body["aqi"]["timestamp"] == "2026-11-29T06:00:00Z"
    assert body["aqi"]["source"] == "OpenAQ v3"
    assert body["aqi"]["source_url"] == "https://explore.openaq.org/locations/8118"

    assert body["advice"]["summary"]
    assert len(body["advice"]["routine_planner"]) == 3
    assert {item["time_of_day"] for item in body["advice"]["routine_planner"]} == {
        "Morning",
        "Midday",
        "Evening",
    }

    assert body["meta"]["fallback_used"] is False
    assert body["meta"]["attempts"] == [
        {"provider": "openaq", "status": "ok", "detail": None}
    ]
    assert body["meta"]["generated_by"] == "gemini"
    assert body["meta"]["fallback_reason"] is None


def test_analyze_reports_fallback_metadata(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    patch_fetch(
        monkeypatch,
        attempts=[
            ProviderAttempt("openaq", "failed", "HTTP 503"),
            ProviderAttempt("waqi", "ok"),
        ],
        fallback_used=True,
    )
    patch_advice(
        monkeypatch,
        generated_by="rule-based",
        fallback_reason="RuntimeError",
    )

    response = client.post("/api/analyze", json=PAYLOAD)

    assert response.status_code == 200
    meta = response.json()["meta"]
    assert meta["fallback_used"] is True
    assert [attempt["status"] for attempt in meta["attempts"]] == ["failed", "ok"]
    assert meta["attempts"][0]["detail"] == "HTTP 503"
    assert meta["generated_by"] == "rule-based"
    assert meta["fallback_reason"] == "RuntimeError"


def test_analyze_returns_503_when_all_providers_fail(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    error = AllProvidersFailedError(
        [
            ProviderAttempt("openaq", "failed", "HTTP 500"),
            ProviderAttempt("waqi", "failed", "request timed out"),
            ProviderAttempt("open-meteo", "failed", "HTTP 500"),
        ]
    )
    patch_fetch(monkeypatch, error=error)
    patch_advice(monkeypatch)

    response = client.post("/api/analyze", json=PAYLOAD)

    assert response.status_code == 503
    detail = response.json()["detail"]
    assert detail["message"].startswith("All air-quality providers failed")
    assert detail["attempts"] == [
        "openaq:failed",
        "waqi:failed",
        "open-meteo:failed",
    ]


@pytest.mark.parametrize(
    "payload",
    [
        {key: value for key, value in PAYLOAD.items() if key != "city"},
        {**PAYLOAD, "city": "   "},
        {**PAYLOAD, "lat": 91},
        {**PAYLOAD, "lon": -181},
        {**PAYLOAD, "persona": "astronaut"},
        {**PAYLOAD, "unexpected": "field"},
    ],
)
def test_analyze_rejects_invalid_payload(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
    payload: dict[str, object],
) -> None:
    async def must_not_call(*args: object, **kwargs: object) -> None:
        raise AssertionError("providers must not be called for invalid input")

    monkeypatch.setattr(aqi_providers, "fetch_air_quality", must_not_call)

    response = client.post("/api/analyze", json=payload)

    assert response.status_code == 422


def test_cors_preflight_allows_frontend_origin(client: TestClient) -> None:
    response = client.options(
        "/api/analyze",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"


def test_cors_preflight_rejects_unknown_origin(client: TestClient) -> None:
    response = client.options(
        "/api/analyze",
        headers={
            "Origin": "https://evil.example",
            "Access-Control-Request-Method": "POST",
        },
    )

    assert "access-control-allow-origin" not in response.headers


def test_analyze_response_is_json(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    patch_fetch(monkeypatch)
    patch_advice(monkeypatch)

    response = client.post("/api/analyze", json=PAYLOAD)

    assert response.headers["content-type"].startswith("application/json")


def test_analyze_route_is_registered(client: TestClient) -> None:
    schema = client.get("/openapi.json").json()

    assert "/api/analyze" in schema["paths"]
    assert "post" in schema["paths"]["/api/analyze"]
