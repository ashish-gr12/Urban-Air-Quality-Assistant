"""LLM-backed smog report generation with a two-provider failover chain.

Provider order:
1. Groq (primary, OpenAI-compatible)
2. OpenRouter (fallback, model ``openrouter/free``)

Both providers use the OpenAI SDK and JSON-object response mode. If every
provider fails, ``AllLLMProvidersFailedError`` is raised so the endpoint can
fall back to the deterministic rule-based report in ``llm_rules``.
"""

from __future__ import annotations

import json
import threading
import time
from typing import Any, Mapping

from cachetools import TTLCache
from openai import APIConnectionError, APIStatusError, APITimeoutError, OpenAI
from pydantic import ValidationError

from .config import Settings, get_settings
from .models import AttemptInfo, SmogReport

GROQ_BASE_URL = "https://api.groq.com/openai/v1"
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
OPENROUTER_MODEL = "openrouter/free"

ADVICE_CACHE_TTL_SECONDS = 900
ADVICE_CACHE_MAXSIZE = 256
_ADVICE_CACHE: TTLCache[tuple[Any, ...], tuple[SmogReport, str, list[AttemptInfo]]] = TTLCache(
    maxsize=ADVICE_CACHE_MAXSIZE,
    ttl=ADVICE_CACHE_TTL_SECONDS,
    timer=lambda: time.monotonic(),
)
_ADVICE_CACHE_LOCK = threading.RLock()


class AllLLMProvidersFailedError(RuntimeError):
    """Raised when no configured LLM provider produced a valid report."""

    def __init__(self, attempts: list[AttemptInfo]):
        self.attempts = list(attempts)
        summary = ", ".join(f"{item.provider}={item.status}" for item in self.attempts)
        super().__init__(f"All LLM providers failed ({summary})")


def _safe_reason(exc: Exception) -> str:
    """Return a short, token-free reason for an attempt failure."""

    status_code = getattr(exc, "status_code", None)
    if isinstance(status_code, int):
        return f"HTTP {status_code}"
    if isinstance(exc, (APITimeoutError, TimeoutError)):
        return "request timed out"
    if isinstance(exc, APIConnectionError):
        return "network error"
    if isinstance(exc, (ValidationError, json.JSONDecodeError)):
        return "invalid JSON response"
    if isinstance(exc, ValueError):
        return "invalid response"
    if isinstance(exc, APIStatusError):
        return f"HTTP {exc.status_code}"
    return exc.__class__.__name__


def _build_client(base_url: str, api_key: str, timeout: float) -> OpenAI:
    return OpenAI(base_url=base_url, api_key=api_key, timeout=timeout)


def _call_provider(client: Any, model: str, prompt: str) -> SmogReport:
    response = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": "You return only valid JSON."},
            {"role": "user", "content": prompt},
        ],
        response_format={"type": "json_object"},
        temperature=0.4,
    )
    content = response.choices[0].message.content
    if not content or not content.strip():
        raise ValueError("empty response")
    return SmogReport.model_validate_json(content)


def _normalize_cache_value(value: Any) -> Any:
    if value is None:
        return None
    if hasattr(value, "value"):
        value = value.value
    if isinstance(value, bool):
        return value
    return str(value).strip().lower()


def _advice_cache_key(
    city: str | None,
    aqi_category: Any,
    persona: Any,
    outdoor_window: Any,
    has_purifier: bool,
    cooking_fuel: Any,
    cross_ventilation: bool,
    sensitive_group: bool,
) -> tuple[Any, ...]:
    return (
        (city or "").strip().lower(),
        _normalize_cache_value(aqi_category),
        _normalize_cache_value(persona),
        _normalize_cache_value(outdoor_window),
        bool(has_purifier),
        _normalize_cache_value(cooking_fuel),
        bool(cross_ventilation),
        bool(sensitive_group),
    )


def generate_smog_report_detailed(
    prompt: str,
    *,
    settings: Settings | None = None,
    clients: Mapping[str, Any] | None = None,
    city: str | None = None,
    aqi_category: Any = None,
    persona: Any = None,
    outdoor_window: Any = None,
    has_purifier: bool = False,
    cooking_fuel: Any = None,
    cross_ventilation: bool = False,
    sensitive_group: bool = False,
) -> tuple[SmogReport, str, list[AttemptInfo], bool]:
    """Try each provider in order and return the report plus cache status."""

    resolved = settings or get_settings()
    injected = clients or {}
    key = _advice_cache_key(
        city,
        aqi_category,
        persona,
        outdoor_window,
        has_purifier,
        cooking_fuel,
        cross_ventilation,
        sensitive_group,
    )

    with _ADVICE_CACHE_LOCK:
        cached = _ADVICE_CACHE.get(key)
    if cached is not None:
        report, provider, attempts = cached
        return report, provider, list(attempts), True

    providers = (
        ("groq", GROQ_BASE_URL, resolved.groq_model, resolved.groq_api_key),
        ("openrouter", OPENROUTER_BASE_URL, OPENROUTER_MODEL, resolved.openrouter_api_key),
    )

    attempts: list[AttemptInfo] = []
    for name, base_url, model, api_key in providers:
        key_value = (api_key or "").strip()
        if not key_value:
            attempts.append(
                AttemptInfo(provider=name, status="skipped", detail="not configured")
            )
            continue

        try:
            client = injected.get(name) or _build_client(
                base_url, key_value, resolved.llm_timeout_seconds
            )
            report = _call_provider(client, model, prompt)
        except Exception as exc:  # noqa: BLE001 - try the next provider
            attempts.append(
                AttemptInfo(provider=name, status="failed", detail=_safe_reason(exc))
            )
            continue

        attempts.append(AttemptInfo(provider=name, status="ok"))
        with _ADVICE_CACHE_LOCK:
            _ADVICE_CACHE[key] = (report, name, list(attempts))
        return report, name, attempts, False

    raise AllLLMProvidersFailedError(attempts)


def generate_smog_report(
    prompt: str,
    *,
    settings: Settings | None = None,
    clients: Mapping[str, Any] | None = None,
    city: str | None = None,
    aqi_category: Any = None,
    persona: Any = None,
    outdoor_window: Any = None,
    has_purifier: bool = False,
    cooking_fuel: Any = None,
    cross_ventilation: bool = False,
    sensitive_group: bool = False,
) -> tuple[SmogReport, str, bool]:
    """Return a validated report, provider, and cache status."""

    report, provider, _, cached = generate_smog_report_detailed(
        prompt,
        settings=settings,
        clients=clients,
        city=city,
        aqi_category=aqi_category,
        persona=persona,
        outdoor_window=outdoor_window,
        has_purifier=has_purifier,
        cooking_fuel=cooking_fuel,
        cross_ventilation=cross_ventilation,
        sensitive_group=sensitive_group,
    )
    return report, provider, cached


def clear_llm_cache() -> None:
    """Clear the process-local LLM advice cache."""

    with _ADVICE_CACHE_LOCK:
        _ADVICE_CACHE.clear()
