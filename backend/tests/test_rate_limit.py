"""Tests for the analyze endpoint rate limiter."""

from fastapi.testclient import TestClient


def test_analyze_rate_limit_returns_429(client: TestClient) -> None:
    app = client.app
    limiter = app.state.analyze_rate_limiter
    limiter.reset()
    limiter.limit = 2

    payload = {
        "city": "Delhi",
        "lat": 28.6139,
        "lon": 77.209,
        "persona": "daily_commuter",
        "outdoor_window": "morning",
        "has_purifier": False,
        "cooking_fuel": "lpg",
        "cross_ventilation": True,
        "sensitive_group": False,
    }

    responses = [client.post("/api/analyze", json=payload) for _ in range(3)]

    assert responses[0].status_code in (200, 503, 500)
    assert responses[1].status_code in (200, 503, 500)
    assert responses[2].status_code == 429
    assert responses[2].headers.get("Retry-After") is not None
