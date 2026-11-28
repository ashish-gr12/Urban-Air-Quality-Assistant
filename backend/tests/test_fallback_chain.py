"""Tests for the AQI fallback chain using mocked HTTP responses."""

from datetime import datetime, timedelta, timezone

import httpx
import pytest
import respx

from app.config import Settings
from app.services.aqi_providers import (
    AllProvidersFailedError,
    AqiFetchResult,
    fetch_air_quality,
)

OPENAQ_LOCATIONS_RE = r"https://api\.openaq\.org/v3/locations(?:\?.*)?$"
OPENAQ_LATEST_RE = r"https://api\.openaq\.org/v3/locations/\d+/latest(?:\?.*)?$"
WAQI_RE = r"https://api\.waqi\.info/feed/geo:.*$"
OPEN_METEO_RE = r"https://air-quality-api\.open-meteo\.com/v1/air-quality.*$"


def iso_hours_ago(hours: float) -> str:
    moment = datetime.now(timezone.utc) - timedelta(hours=hours)
    return moment.replace(microsecond=0).isoformat().replace("+00:00", "Z")


def openaq_latest(hours_ago: float = 1) -> dict:
    timestamp = iso_hours_ago(hours_ago)
    return {
        "meta": {"page": 1, "limit": 10, "found": 2},
        "results": [
            {
                "datetime": {"utc": timestamp, "local": timestamp},
                "value": 300.0,
                "sensorsId": 391,
            },
            {
                "datetime": {"utc": timestamp, "local": timestamp},
                "value": 187.4,
                "sensorsId": 388,
            },
        ],
    }


OPENAQ_LATEST = openaq_latest(1)
OPENAQ_READING_TIME = OPENAQ_LATEST["results"][1]["datetime"]["utc"]

OPENAQ_LOCATIONS = {
    "meta": {"page": 1, "limit": 10, "found": 1},
    "results": [
        {
            "id": 8118,
            "name": "Anand Vihar, Delhi - DPCC",
            "coordinates": {"latitude": 28.6469, "longitude": 77.3163},
            "distance": 1200.0,
            "datetimeLast": {"utc": OPENAQ_READING_TIME},
            "sensors": [
                {"id": 391, "parameter": {"id": 1, "name": "pm10", "units": "ug/m3"}},
                {"id": 388, "parameter": {"id": 2, "name": "pm25", "units": "ug/m3"}},
            ],
        }
    ],
}

WAQI_OK = {
    "status": "ok",
    "data": {
        "aqi": 168,
        "iaqi": {"pm25": {"v": 142}},
        "city": {
            "name": "Anand Vihar, Delhi, India",
            "url": "https://aqicn.org/city/india/delhi/anand-vihar",
        },
        "time": {"iso": "2026-11-29T11:00:00+05:30", "s": 1764400000},
    },
}

OPEN_METEO_OK = {
    "latitude": 28.6,
    "longitude": 77.2,
    "timezone": "Asia/Kolkata",
    "current": {"time": "2026-11-29T11:00", "pm2_5": 98.6},
}


def make_settings(**overrides: object) -> Settings:
    values: dict[str, object] = {
        "openaq_api_key": "test-openaq-key",
        "waqi_token": "test-waqi-token",
        "request_timeout_seconds": 5.0,
    }
    values.update(overrides)
    return Settings(_env_file=None, **values)  # type: ignore[arg-type]


async def run_chain(settings: Settings | None = None) -> AqiFetchResult:
    async with httpx.AsyncClient() as client:
        return await fetch_air_quality(
            28.6,
            77.2,
            settings=settings or make_settings(),
            client=client,
        )


def statuses(result: AqiFetchResult) -> list[str]:
    return [attempt.status for attempt in result.attempts]


@respx.mock
async def test_openaq_success_uses_first_tier() -> None:
    respx.get(url__regex=OPENAQ_LOCATIONS_RE).mock(
        return_value=httpx.Response(200, json=OPENAQ_LOCATIONS)
    )
    respx.get(url__regex=OPENAQ_LATEST_RE).mock(
        return_value=httpx.Response(200, json=OPENAQ_LATEST)
    )

    result = await run_chain()
    reading = result.reading

    assert reading.pm25 == 187.4
    assert reading.station == "Anand Vihar, Delhi - DPCC"
    assert reading.timestamp == OPENAQ_READING_TIME
    assert reading.source == "OpenAQ v3"
    assert reading.source_url == "https://explore.openaq.org/locations/8118"
    assert statuses(result) == ["ok"]
    assert result.fallback_used is False


@respx.mock
async def test_openaq_stale_reading_falls_back_to_waqi() -> None:
    respx.get(url__regex=OPENAQ_LOCATIONS_RE).mock(
        return_value=httpx.Response(200, json=OPENAQ_LOCATIONS)
    )
    respx.get(url__regex=OPENAQ_LATEST_RE).mock(
        return_value=httpx.Response(200, json=openaq_latest(hours_ago=24 * 365 * 5))
    )
    respx.get(url__regex=WAQI_RE).mock(return_value=httpx.Response(200, json=WAQI_OK))

    result = await run_chain()

    assert statuses(result) == ["failed", "ok"]
    assert (
        result.attempts[0].detail
        == "No recent OpenAQ PM2.5 measurement found near the coordinates"
    )


@respx.mock
async def test_openaq_failure_falls_back_to_waqi() -> None:
    respx.get(url__regex=OPENAQ_LOCATIONS_RE).mock(
        return_value=httpx.Response(503)
    )
    respx.get(url__regex=WAQI_RE).mock(return_value=httpx.Response(200, json=WAQI_OK))

    result = await run_chain()
    reading = result.reading

    assert statuses(result) == ["failed", "ok"]
    assert result.attempts[0].detail == "HTTP 503"
    assert result.fallback_used is True
    assert reading.pm25 == 142.0
    assert reading.station == "Anand Vihar, Delhi, India"
    assert reading.timestamp == "2026-11-29T11:00:00+05:30"
    assert reading.source == "WAQI / AQICN (CPCB)"
    assert reading.source_url == "https://aqicn.org/city/india/delhi/anand-vihar"


@respx.mock
async def test_openaq_and_waqi_failure_falls_back_to_open_meteo() -> None:
    respx.get(url__regex=OPENAQ_LOCATIONS_RE).mock(
        return_value=httpx.Response(500)
    )
    respx.get(url__regex=WAQI_RE).mock(return_value=httpx.Response(500))
    respx.get(url__regex=OPEN_METEO_RE).mock(
        return_value=httpx.Response(200, json=OPEN_METEO_OK)
    )

    result = await run_chain()
    reading = result.reading

    assert statuses(result) == ["failed", "failed", "ok"]
    assert result.fallback_used is True
    assert reading.pm25 == 98.6
    assert reading.station == "Open-Meteo grid (28.6000, 77.2000)"
    assert reading.timestamp == "2026-11-29T11:00"
    assert reading.source == "Open-Meteo Air Quality"
    assert reading.source_url == "https://open-meteo.com/en/docs/air-quality-api"


@respx.mock
async def test_all_providers_failing_raises() -> None:
    respx.get(url__regex=OPENAQ_LOCATIONS_RE).mock(
        return_value=httpx.Response(500)
    )
    respx.get(url__regex=WAQI_RE).mock(return_value=httpx.Response(500))
    respx.get(url__regex=OPEN_METEO_RE).mock(return_value=httpx.Response(500))

    with pytest.raises(AllProvidersFailedError) as exc_info:
        await run_chain()

    assert [a.status for a in exc_info.value.attempts] == [
        "failed",
        "failed",
        "failed",
    ]


@respx.mock
async def test_missing_openaq_key_is_skipped() -> None:
    respx.get(url__regex=WAQI_RE).mock(return_value=httpx.Response(200, json=WAQI_OK))

    result = await run_chain(make_settings(openaq_api_key=None))

    assert statuses(result) == ["skipped", "ok"]
    assert result.attempts[0].detail == "not configured"
    assert result.fallback_used is True


@respx.mock
async def test_missing_both_keys_uses_open_meteo() -> None:
    respx.get(url__regex=OPEN_METEO_RE).mock(
        return_value=httpx.Response(200, json=OPEN_METEO_OK)
    )

    result = await run_chain(make_settings(openaq_api_key=None, waqi_token=None))

    assert statuses(result) == ["skipped", "skipped", "ok"]
    assert result.attempts[1].detail == "not configured"
    assert result.fallback_used is True
    assert result.reading.source == "Open-Meteo Air Quality"


@respx.mock
async def test_waqi_error_payload_falls_through() -> None:
    respx.get(url__regex=WAQI_RE).mock(
        return_value=httpx.Response(200, json={"status": "error", "data": "Invalid key"})
    )
    respx.get(url__regex=OPEN_METEO_RE).mock(
        return_value=httpx.Response(200, json=OPEN_METEO_OK)
    )

    result = await run_chain(make_settings(openaq_api_key=None))

    assert statuses(result) == ["skipped", "failed", "ok"]
    assert result.attempts[1].detail == "WAQI returned a non-ok status"


@respx.mock
async def test_timeout_is_recorded_and_falls_back() -> None:
    respx.get(url__regex=OPENAQ_LOCATIONS_RE).mock(
        side_effect=httpx.TimeoutException("timed out")
    )
    respx.get(url__regex=WAQI_RE).mock(return_value=httpx.Response(200, json=WAQI_OK))

    result = await run_chain()

    assert statuses(result) == ["failed", "ok"]
    assert result.attempts[0].detail == "request timed out"


@respx.mock
async def test_openaq_without_stations_falls_back() -> None:
    respx.get(url__regex=OPENAQ_LOCATIONS_RE).mock(
        return_value=httpx.Response(200, json={"results": []})
    )
    respx.get(url__regex=WAQI_RE).mock(return_value=httpx.Response(200, json=WAQI_OK))

    result = await run_chain()

    assert statuses(result) == ["failed", "ok"]
    assert result.attempts[0].detail == "No OpenAQ station found near the coordinates"


@respx.mock
async def test_open_meteo_missing_pm25_is_a_failure() -> None:
    respx.get(url__regex=OPEN_METEO_RE).mock(
        return_value=httpx.Response(200, json={"current": {"time": "2026-11-29T11:00"}})
    )

    with pytest.raises(AllProvidersFailedError) as exc_info:
        await run_chain(make_settings(openaq_api_key=None, waqi_token=None))

    assert [a.status for a in exc_info.value.attempts] == [
        "skipped",
        "skipped",
        "failed",
    ]
    assert (
        exc_info.value.attempts[2].detail
        == "Open-Meteo PM2.5 value is missing or not numeric"
    )


@respx.mock
async def test_error_details_never_leak_tokens() -> None:
    respx.get(url__regex=WAQI_RE).mock(return_value=httpx.Response(401))
    respx.get(url__regex=OPEN_METEO_RE).mock(
        return_value=httpx.Response(200, json=OPEN_METEO_OK)
    )

    result = await run_chain(make_settings(openaq_api_key=None))

    assert result.attempts[1].detail == "HTTP 401"
    assert "test-waqi-token" not in repr(result.attempts)
    assert "token=" not in repr(result.attempts)


@respx.mock
async def test_reading_metadata_is_always_populated() -> None:
    respx.get(url__regex=OPEN_METEO_RE).mock(
        return_value=httpx.Response(200, json=OPEN_METEO_OK)
    )

    result = await run_chain(make_settings(openaq_api_key=None, waqi_token=None))
    reading = result.reading

    assert reading.station
    assert reading.timestamp
    assert reading.source
    assert reading.source_url.startswith("https://")
