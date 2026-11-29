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
from typing import Any, Mapping

from openai import APIConnectionError, APIStatusError, APITimeoutError, OpenAI
from pydantic import ValidationError

from .config import Settings, get_settings
from .models import AttemptInfo, SmogReport

GROQ_BASE_URL = "https://api.groq.com/openai/v1"
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
OPENROUTER_MODEL = "openrouter/free"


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


def generate_smog_report_detailed(
    prompt: str,
    *,
    settings: Settings | None = None,
    clients: Mapping[str, Any] | None = None,
) -> tuple[SmogReport, str, list[AttemptInfo]]:
    """Try each provider in order and return the report plus attempt details."""

    resolved = settings or get_settings()
    injected = clients or {}
    providers = (
        ("groq", GROQ_BASE_URL, resolved.groq_model, resolved.groq_api_key),
        ("openrouter", OPENROUTER_BASE_URL, OPENROUTER_MODEL, resolved.openrouter_api_key),
    )

    attempts: list[AttemptInfo] = []
    for name, base_url, model, api_key in providers:
        key = (api_key or "").strip()
        if not key:
            attempts.append(
                AttemptInfo(provider=name, status="skipped", detail="not configured")
            )
            continue

        try:
            client = injected.get(name) or _build_client(
                base_url, key, resolved.llm_timeout_seconds
            )
            report = _call_provider(client, model, prompt)
        except Exception as exc:  # noqa: BLE001 - try the next provider
            attempts.append(
                AttemptInfo(provider=name, status="failed", detail=_safe_reason(exc))
            )
            continue

        attempts.append(AttemptInfo(provider=name, status="ok"))
        return report, name, attempts

    raise AllLLMProvidersFailedError(attempts)


def generate_smog_report(
    prompt: str,
    *,
    settings: Settings | None = None,
    clients: Mapping[str, Any] | None = None,
) -> tuple[SmogReport, str]:
    """Return a validated report and the provider that produced it."""

    report, provider, _ = generate_smog_report_detailed(
        prompt, settings=settings, clients=clients
    )
    return report, provider
