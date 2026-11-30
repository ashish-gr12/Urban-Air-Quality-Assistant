"""Tests for location autocomplete."""

import httpx
import pytest
import respx

from app.services.geocoding import fetch_locations


OPEN_METEO_GEOCODING_RE = r"https://geocoding-api\.open-meteo\.com/v1/search.*$"


@pytest.mark.asyncio
async def test_locations_search_returns_matching_locations() -> None:
    payload = {
        "results": [
            {
                "name": "Delhi",
                "latitude": 28.6139,
                "longitude": 77.2090,
                "admin1": "Delhi",
                "admin2": "New Delhi",
                "country": "India",
            }
        ]
    }
    with respx.mock:
        respx.get(url__regex=OPEN_METEO_GEOCODING_RE).mock(
            return_value=httpx.Response(200, json=payload)
        )
        results = await fetch_locations("Del", country="IN", limit=5)

    assert results == [
        {
            "label": "Delhi, New Delhi, Delhi, India",
            "city": "Delhi",
            "state": "Delhi",
            "district": "New Delhi",
            "lat": 28.6139,
            "lon": 77.2090,
        }
    ]


@pytest.mark.asyncio
async def test_locations_blank_query_returns_empty_list() -> None:
    results = await fetch_locations("   ")

    assert results == []


@pytest.mark.asyncio
async def test_locations_timeout_returns_empty_list() -> None:
    with respx.mock:
        respx.get(url__regex=OPEN_METEO_GEOCODING_RE).mock(
            side_effect=httpx.TimeoutException("timed out")
        )
        results = await fetch_locations("Delhi")

    assert results == []


@pytest.mark.asyncio
async def test_locations_cache_hit_skips_http_calls() -> None:
    payload = {
        "results": [
            {
                "name": "Delhi",
                "latitude": 28.6139,
                "longitude": 77.2090,
                "admin1": "Delhi",
                "admin2": "New Delhi",
                "country": "India",
            }
        ]
    }
    with respx.mock:
        route = respx.get(url__regex=OPEN_METEO_GEOCODING_RE).mock(
            return_value=httpx.Response(200, json=payload)
        )
        first = await fetch_locations("Delhi")
        second = await fetch_locations("Delhi")

    assert first == second
    assert route.call_count == 1