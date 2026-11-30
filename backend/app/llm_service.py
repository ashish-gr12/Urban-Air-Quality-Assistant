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
from dataclasses import dataclass
from typing import Any, Mapping

from cachetools import TTLCache
from openai import APIConnectionError, APIStatusError, APITimeoutError, OpenAI
from pydantic import ValidationError

from .config import Settings, get_settings
from .models import AttemptInfo, SmogReport

GROQ_BASE_URL = "https://api.groq.com/openai/v1"
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
OPENROUTER_MODEL = "openrouter/free"

STRICT_JSON_SCHEMA = {
    "type": "json_schema",
    "json_schema": {
        "name": "smog_report",
        "strict": True,
        "schema": SmogReport.model_json_schema(),
    },
}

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
        """Initialize the error with the provider attempts."""
        self.attempts = list(attempts)
        summary = ", ".join(f"{item.provider}={item.status}" for item in self.attempts)
        super().__init__(f"All LLM providers failed ({summary})")


@dataclass(frozen=True)
class _ProviderConfig:
    """Configuration for one attempt in the LLM provider chain."""

    name: str
    base_url: str
    model: str
    api_key: str | None
    timeout: float
    reasoning_effort: str | None = None
    response_format: Mapping[str, Any] | None = None
    max_tokens: int | None = None
    extra_body: Mapping[str, Any] | None = None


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


def _strip_markdown_fence(content: str) -> str:
    """Remove a surrounding Markdown code fence from an LLM response."""
    text = content.strip()
    if not text.startswith("```"):
        return text

    lines = text.splitlines()
    if lines and lines[0].strip().startswith("```"):
        lines = lines[1:]
    if lines and lines[-1].strip() == "```":
        lines = lines[:-1]
    text = "\n".join(lines).strip()
    if text.lower().startswith("json\n"):
        text = text[5:].lstrip()
    return text


def _call_provider(
    client: Any,
    model: str,
    prompt: str,
    *,
    reasoning_effort: str | None = None,
    max_tokens: int | None = None,
    response_format: Mapping[str, Any] | None = None,
    extra_body: Mapping[str, Any] | None = None,
) -> SmogReport:
    request: dict[str, Any] = {
        "model": model,
        "messages": [
            {"role": "system", "content": "You return only valid JSON."},
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.4,
    }
    if response_format is not None:
        request["response_format"] = response_format
    if reasoning_effort is not None:
        request["reasoning_effort"] = reasoning_effort
    if max_tokens is not None:
        request["max_tokens"] = max_tokens
    if extra_body is not None:
        request["extra_body"] = extra_body

    response = client.chat.completions.create(**request)
    content = response.choices[0].message.content
    cleaned = _strip_markdown_fence(content or "")
    if not cleaned.strip():
        raise ValueError("empty response")
    return SmogReport.model_validate_json(cleaned)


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
        _ProviderConfig(
            name="groq",
            base_url=GROQ_BASE_URL,
            model=resolved.groq_model or "openai/gpt-oss-120b",
            api_key=resolved.groq_api_key,
            timeout=resolved.llm_timeout_seconds,
            reasoning_effort="low",
            response_format=STRICT_JSON_SCHEMA,
        ),
        _ProviderConfig(
            name="groq-qwen",
            base_url=GROQ_BASE_URL,
            model="qwen/qwen3.8-27b",
            api_key=resolved.groq_api_key,
            timeout=resolved.llm_timeout_seconds,
            reasoning_effort="none",
            response_format=STRICT_JSON_SCHEMA,
        ),
        _ProviderConfig(
            name="openrouter",
            base_url=OPENROUTER_BASE_URL,
            model=OPENROUTER_MODEL,
            api_key=resolved.openrouter_api_key,
            timeout=10.0,
            response_format={"type": "json_object"},
            max_tokens=900,
            extra_body={"reasoning": {"max_tokens": 128}},
        ),
    )

    attempts: list[AttemptInfo] = []
    for provider in providers:
        key_value = (provider.api_key or "").strip()
        if not key_value:
            attempts.append(
                AttemptInfo(provider=provider.name, status="skipped", detail="not configured")
            )
            continue

        client = injected.get(provider.name)
        if client is None and provider.name.startswith("groq"):
            client = injected.get("groq")
        if client is None:
            client = _build_client(provider.base_url, key_value, provider.timeout)

        try:
            report = _call_provider(
                client,
                provider.model,
                prompt,
                reasoning_effort=provider.reasoning_effort,
                max_tokens=provider.max_tokens,
                response_format=provider.response_format,
                extra_body=provider.extra_body,
            )
        except Exception as exc:  # noqa: BLE001 - try the next provider
            attempts.append(
                AttemptInfo(provider=provider.name, status="failed", detail=_safe_reason(exc))
            )
            continue

        attempts.append(AttemptInfo(provider=provider.name, status="ok"))
        with _ADVICE_CACHE_LOCK:
            _ADVICE_CACHE[key] = (report, provider.name, list(attempts))
        return report, provider.name, attempts, False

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
