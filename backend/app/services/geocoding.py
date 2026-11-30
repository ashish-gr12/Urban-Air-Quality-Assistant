"""Open-Meteo geocoding used by the location autocomplete endpoint."""

from __future__ import annotations

import asyncio
import math
import time
from typing import Any

import httpx
from cachetools import TTLCache

from ..config import Settings, get_settings

OPEN_METEO_GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"

GEOCODING_CACHE_TTL_SECONDS = 900
GEOCODING_CACHE_MAXSIZE = 256
_GEOCODING_CACHE: TTLCache[tuple[str, str | None, int], list[dict[str, Any]]] = TTLCache(
    maxsize=GEOCODING_CACHE_MAXSIZE,
    ttl=GEOCODING_CACHE_TTL_SECONDS,
    timer=lambda: time.monotonic(),
)
_GEOCODING_CACHE_LOCK = asyncio.Lock()


def _cache_key(query: str, country: str | None, limit: int) -> tuple[str, str | None, int]:
    return (query.strip().lower(), (country or "").strip().upper() or None, limit)


def _build_label(result: dict[str, Any]) -> str:
    parts: list[str] = []
    for value in (
        result.get("name"),
        result.get("admin2"),
        result.get("admin1"),
        result.get("country"),
    ):
        if isinstance(value, str) and value.strip():
            parts.append(value.strip())
    return ", ".join(parts)


def _normalize_result(result: dict[str, Any]) -> dict[str, Any] | None:
    name = result.get("name")
    latitude = result.get("latitude")
    longitude = result.get("longitude")
    if not isinstance(name, str) or not name.strip():
        return None
    try:
        lat = float(latitude)
        lon = float(longitude)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(lat) or not math.isfinite(lon):
        return None
    if lat < -90 or lat > 90 or lon < -180 or lon > 180:
        return None

    return {
        "label": _build_label(result),
        "city": name.strip(),
        "state": result.get("admin1") if isinstance(result.get("admin1"), str) else None,
        "district": result.get("admin2") if isinstance(result.get("admin2"), str) else None,
        "lat": lat,
        "lon": lon,
    }


async def fetch_locations(
    query: str,
    *,
    country: str | None = "IN",
    limit: int = 8,
    settings: Settings | None = None,
    client: httpx.AsyncClient | None = None,
) -> list[dict[str, Any]]:
    """Fetch and normalize Open-Meteo geocoding results."""

    normalized_query = query.strip()
    if len(normalized_query) < 2:
        return []

    resolved_settings = settings or get_settings()
    normalized_country = (country or "").strip().upper() or None
    cache_key = _cache_key(normalized_query, normalized_country, limit)

    async with _GEOCODING_CACHE_LOCK:
        cached = _GEOCODING_CACHE.get(cache_key)
    if cached is not None:
        return [dict(item) for item in cached]

    owns_client = client is None
    if client is None:
        client = httpx.AsyncClient(timeout=resolved_settings.request_timeout_seconds)

    params: dict[str, Any] = {
        "name": normalized_query,
        "count": limit,
        "language": "en",
        "format": "json",
    }
    if normalized_country:
        params["countryCode"] = normalized_country

    try:
        response = await client.get(OPEN_METEO_GEOCODING_URL, params=params)
        response.raise_for_status()
        payload = response.json()
    except (httpx.TimeoutException, httpx.RequestError, httpx.HTTPStatusError, ValueError):
        return []
    finally:
        if owns_client:
            await client.aclose()

    results = payload.get("results") if isinstance(payload, dict) else None
    if not isinstance(results, list):
        return []

    locations: list[dict[str, Any]] = []
    for result in results:
        if not isinstance(result, dict):
            continue
        normalized = _normalize_result(result)
        if normalized is not None:
            locations.append(normalized)

    async with _GEOCODING_CACHE_LOCK:
        _GEOCODING_CACHE[cache_key] = [dict(item) for item in locations]
    return locations


def clear_geocoding_cache() -> None:
    """Clear the process-local geocoding cache."""

    _GEOCODING_CACHE.clear()
