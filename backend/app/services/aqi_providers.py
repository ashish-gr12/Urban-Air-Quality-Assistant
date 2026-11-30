"""Three-tier air quality provider chain.

Tiers, tried in order:
    1. OpenAQ v3 (requires OPENAQ_API_KEY)
    2. WAQI / AQICN (requires WAQI_TOKEN), prefers CPCB stations
    3. Open-Meteo Air Quality (zero-key fallback)

Every successful reading is normalized to :class:`AqiReading`, which always
carries a station name, timestamp, source name, and source URL. Provider
failures are recorded (with sanitized messages so tokens never leak) and the
chain moves on to the next tier.
"""

from __future__ import annotations

import asyncio
import dataclasses
import math
import time
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any

import httpx
from cachetools import TTLCache

from ..config import Settings, get_settings

OPENAQ_BASE_URL = "https://api.openaq.org/v3"
WAQI_BASE_URL = "https://api.waqi.info"
OPEN_METEO_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"

OPENAQ_RADIUS_METERS = 25_000
OPENAQ_LOCATION_LIMIT = 10
OPENAQ_MAX_STATION_CANDIDATES = 5
OPENAQ_MAX_READING_AGE_HOURS = 72
PM25_PARAMETER_ID = 2


class AqiProviderError(RuntimeError):
    """Raised when a single provider cannot return a usable PM2.5 reading."""


class AllProvidersFailedError(RuntimeError):
    """Raised when every tier in the chain is skipped or fails."""

    def __init__(self, attempts: list["ProviderAttempt"]) -> None:
        """Initialize with provider attempts."""
        self.attempts = list(attempts)
        summary = ", ".join(f"{a.provider}={a.status}" for a in self.attempts)
        super().__init__(f"All AQI providers failed ({summary})")


@dataclass(frozen=True)
class AqiReading:
    """Normalized PM2.5 reading from any provider."""

    pm25: float
    station: str
    timestamp: str
    source: str
    source_url: str


@dataclass(frozen=True)
class ProviderAttempt:
    """Outcome of one tier in the fallback chain."""

    provider: str
    status: str  # "ok" | "failed" | "skipped"
    detail: str | None = None


@dataclass(frozen=True)
class AqiFetchResult:
    """Successful chain result plus diagnostics."""

    reading: AqiReading
    attempts: list[ProviderAttempt] = field(default_factory=list)
    fallback_used: bool = False
    cached: bool = False


def _as_float(value: Any, label: str) -> float:
    try:
        number = float(value)
    except (TypeError, ValueError) as exc:
        raise AqiProviderError(f"{label} value is missing or not numeric") from exc
    if not math.isfinite(number) or number < 0:
        raise AqiProviderError(f"{label} value is not a valid concentration")
    return number


def _extract_timestamp(value: Any) -> str | None:
    if isinstance(value, str) and value.strip():
        return value.strip()
    if isinstance(value, dict):
        for key in ("utc", "local", "iso"):
            candidate = value.get(key)
            if isinstance(candidate, str) and candidate.strip():
                return candidate.strip()
    return None


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def _pm25_sensor_ids(location: dict[str, Any]) -> set[int]:
    """Return the sensor ids on a location that measure PM2.5."""
    sensor_ids: set[int] = set()
    for sensor in location.get("sensors") or []:
        parameter = sensor.get("parameter") or {}
        name = str(parameter.get("name", "")).lower()
        if name == "pm25" or parameter.get("id") == PM25_PARAMETER_ID:
            sensor_id = sensor.get("id")
            if sensor_id is not None:
                sensor_ids.add(sensor_id)
    return sensor_ids


def _parse_iso_datetime(value: str | None) -> datetime | None:
    if not value:
        return None
    text = value.strip()
    if text.endswith("Z"):
        text = f"{text[:-1]}+00:00"
    try:
        parsed = datetime.fromisoformat(text)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed


def _is_recent(
    timestamp: str,
    max_age_hours: float = OPENAQ_MAX_READING_AGE_HOURS,
) -> bool:
    parsed = _parse_iso_datetime(timestamp)
    if parsed is None:
        return False
    age_seconds = (
        datetime.now(timezone.utc) - parsed.astimezone(timezone.utc)
    ).total_seconds()
    return age_seconds <= max_age_hours * 3600


def _configured(value: str | None) -> bool:
    return bool(value and value.strip())


def _safe_error(exc: Exception) -> str:
    """Return a short, token-free description of a provider failure."""
    if isinstance(exc, AqiProviderError):
        return str(exc)
    if isinstance(exc, httpx.TimeoutException):
        return "request timed out"
    if isinstance(exc, httpx.HTTPStatusError):
        return f"HTTP {exc.response.status_code}"
    if isinstance(exc, httpx.RequestError):
        return "network error"
    return exc.__class__.__name__


async def fetch_openaq(
    client: httpx.AsyncClient,
    lat: float,
    lon: float,
    settings: Settings,
) -> AqiReading:
    """Tier 1: nearest OpenAQ v3 station with a PM2.5 measurement."""
    api_key = (settings.openaq_api_key or "").strip()
    if not api_key:
        raise AqiProviderError("OPENAQ_API_KEY is not configured")

    headers = {"X-API-Key": api_key}
    locations_response = await client.get(
        f"{OPENAQ_BASE_URL}/locations",
        params={
            "coordinates": f"{lat},{lon}",
            "radius": OPENAQ_RADIUS_METERS,
            "limit": OPENAQ_LOCATION_LIMIT,
            "parameters_id": PM25_PARAMETER_ID,
        },
        headers=headers,
    )
    locations_response.raise_for_status()
    locations = locations_response.json().get("results") or []
    if not locations:
        raise AqiProviderError("No OpenAQ station found near the coordinates")

    locations.sort(
        key=lambda item: item.get("distance")
        if isinstance(item.get("distance"), (int, float))
        else math.inf
    )

    for location in locations[:OPENAQ_MAX_STATION_CANDIDATES]:
        location_id = location.get("id")
        sensor_ids = _pm25_sensor_ids(location)
        if location_id is None or not sensor_ids:
            continue

        latest_response = await client.get(
            f"{OPENAQ_BASE_URL}/locations/{location_id}/latest",
            headers=headers,
        )
        latest_response.raise_for_status()
        results = latest_response.json().get("results") or []

        candidates: list[tuple[datetime, str, float]] = []
        for item in results:
            if item.get("sensorsId") not in sensor_ids:
                continue
            try:
                candidate_pm25 = _as_float(item.get("value"), "OpenAQ PM2.5")
            except AqiProviderError:
                continue
            candidate_timestamp = _extract_timestamp(item.get("datetime"))
            parsed_timestamp = _parse_iso_datetime(candidate_timestamp)
            if candidate_timestamp is None or parsed_timestamp is None:
                continue
            candidates.append((parsed_timestamp, candidate_timestamp, candidate_pm25))

        if not candidates:
            continue

        candidates.sort(key=lambda candidate: candidate[0], reverse=True)
        _, timestamp, pm25 = candidates[0]
        if not _is_recent(timestamp):
            continue

        station = location.get("name") or f"OpenAQ station {location_id}"
        return AqiReading(
            pm25=pm25,
            station=str(station),
            timestamp=timestamp,
            source="OpenAQ v3",
            source_url=f"https://explore.openaq.org/locations/{location_id}",
        )

    raise AqiProviderError(
        "No recent OpenAQ PM2.5 measurement found near the coordinates"
    )


async def fetch_waqi(
    client: httpx.AsyncClient,
    lat: float,
    lon: float,
    settings: Settings,
) -> AqiReading:
    """Tier 2: WAQI/AQICN station nearest the coordinates (CPCB network)."""
    token = (settings.waqi_token or "").strip()
    if not token:
        raise AqiProviderError("WAQI_TOKEN is not configured")

    response = await client.get(
        f"{WAQI_BASE_URL}/feed/geo:{lat};{lon}/",
        params={"token": token},
    )
    response.raise_for_status()
    payload = response.json()

    if payload.get("status") != "ok":
        raise AqiProviderError("WAQI returned a non-ok status")

    data = payload.get("data") or {}
    iaqi = data.get("iaqi") or {}
    pm25_block = iaqi.get("pm25") or {}
    pm25 = _as_float(pm25_block.get("v"), "WAQI PM2.5")

    city = data.get("city") or {}
    station = city.get("name") or f"WAQI station near {lat:.4f}, {lon:.4f}"
    timestamp = _extract_timestamp(data.get("time")) or _utc_now_iso()
    source_url = city.get("url") or "https://aqicn.org/map/india/"

    return AqiReading(
        pm25=pm25,
        station=str(station),
        timestamp=timestamp,
        source="WAQI / AQICN (CPCB)",
        source_url=str(source_url),
    )


async def fetch_open_meteo(
    client: httpx.AsyncClient,
    lat: float,
    lon: float,
    settings: Settings,
) -> AqiReading:
    """Tier 3: zero-key Open-Meteo Air Quality grid reading."""
    response = await client.get(
        OPEN_METEO_URL,
        params={
            "latitude": lat,
            "longitude": lon,
            "current": "pm2_5",
            "timezone": "auto",
        },
    )
    response.raise_for_status()
    payload = response.json()

    current = payload.get("current") or {}
    pm25 = _as_float(current.get("pm2_5"), "Open-Meteo PM2.5")
    timestamp = _extract_timestamp(current.get("time")) or _utc_now_iso()

    return AqiReading(
        pm25=pm25,
        station=f"Open-Meteo grid ({lat:.4f}, {lon:.4f})",
        timestamp=timestamp,
        source="Open-Meteo Air Quality",
        source_url="https://open-meteo.com/en/docs/air-quality-api",
    )


async def fetch_air_quality(
    lat: float,
    lon: float,
    settings: Settings | None = None,
    client: httpx.AsyncClient | None = None,
) -> AqiFetchResult:
    """Run the tiered fallback chain and return the first usable reading.

    Raises:
        AllProvidersFailedError: when every tier is skipped or fails.
    """
    resolved_settings = settings or get_settings()
    owns_client = client is None
    if client is None:
        client = httpx.AsyncClient(timeout=resolved_settings.request_timeout_seconds)

    attempts: list[ProviderAttempt] = []
    providers = (
        ("openaq", _configured(resolved_settings.openaq_api_key), fetch_openaq),
        ("waqi", _configured(resolved_settings.waqi_token), fetch_waqi),
        ("open-meteo", True, fetch_open_meteo),
    )

    try:
        for index, (name, is_configured, fetch) in enumerate(providers):
            if not is_configured:
                attempts.append(ProviderAttempt(name, "skipped", "not configured"))
                continue
            try:
                reading = await fetch(client, lat, lon, resolved_settings)
            except Exception as exc:  # noqa: BLE001 - isolate provider failures
                attempts.append(ProviderAttempt(name, "failed", _safe_error(exc)))
                continue

            attempts.append(ProviderAttempt(name, "ok"))
            return AqiFetchResult(
                reading=reading,
                attempts=attempts,
                fallback_used=index > 0,
            )

        raise AllProvidersFailedError(attempts)
    finally:
        if owns_client:
            await client.aclose()

AQI_CACHE_TTL_SECONDS = 900
AQI_CACHE_MAXSIZE = 256
_AQI_CACHE: TTLCache[tuple[float, float], AqiFetchResult] = TTLCache(
    maxsize=AQI_CACHE_MAXSIZE,
    ttl=AQI_CACHE_TTL_SECONDS,
    timer=lambda: time.monotonic(),
)
_AQI_CACHE_LOCK = asyncio.Lock()


def _aqi_cache_key(lat: float, lon: float) -> tuple[float, float]:
    return (round(float(lat), 2), round(float(lon), 2))


async def fetch_air_quality_cached(
    lat: float,
    lon: float,
    *,
    settings: Settings | None = None,
    client: httpx.AsyncClient | None = None,
) -> AqiFetchResult:
    """Run the AQI chain, caching successful readings for 900 seconds."""
    key = _aqi_cache_key(lat, lon)
    async with _AQI_CACHE_LOCK:
        cached = _AQI_CACHE.get(key)
    if cached is not None:
        return dataclasses.replace(cached, cached=True)

    result = await fetch_air_quality(lat, lon, settings=settings, client=client)
    async with _AQI_CACHE_LOCK:
        _AQI_CACHE[key] = dataclasses.replace(result, cached=False)
    return dataclasses.replace(result, cached=False)


async def fetch_aqi_with_fallback(
    city: str,
    lat: float,
    lon: float,
    *,
    settings: Settings | None = None,
    client: httpx.AsyncClient | None = None,
) -> AqiFetchResult:
    """Cached AQI entry point used by the API layer."""
    return await fetch_air_quality_cached(lat, lon, settings=settings, client=client)


def clear_aqi_cache() -> None:
    """Clear the process-local AQI cache."""
    _AQI_CACHE.clear()
