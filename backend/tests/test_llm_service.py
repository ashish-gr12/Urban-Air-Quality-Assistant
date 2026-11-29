"""Tests for the Groq -> OpenRouter LLM failover chain."""

from types import SimpleNamespace
from typing import Any

import pytest

from app import llm_service
from app.config import Settings
from app.models import (
    AttemptInfo,
    ImpactJustification,
    RoutineSlot,
    RoutineSwap,
    SmogReport,
)


def sample_report() -> SmogReport:
    return SmogReport(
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


def make_settings(**overrides: Any) -> Settings:
    values: dict[str, Any] = {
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
        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=self.content))]
        )


class FakeClient:
    def __init__(self, *, content: str | None = None, error: Exception | None = None):
        self.completions = FakeCompletions(content=content, error=error)
        self.chat = SimpleNamespace(completions=self.completions)


def test_groq_success_is_primary() -> None:
    report = sample_report()
    groq = FakeClient(content=report.model_dump_json())
    openrouter = FakeClient(error=AssertionError("fallback must not be called"))

    result, provider, attempts, cached = llm_service.generate_smog_report_detailed(
        "prompt", settings=make_settings(), clients={"groq": groq, "openrouter": openrouter}
    )

    assert provider == "groq"
    assert result == report
    assert attempts == [AttemptInfo(provider="groq", status="ok")]
    assert openrouter.completions.calls == []

    call = groq.completions.calls[0]
    assert call["model"] == "openai/gpt-oss-120b"
    assert call["response_format"] == {
        "type": "json_schema",
        "json_schema": {
            "name": "smog_report",
            "strict": True,
            "schema": SmogReport.model_json_schema(),
        },
    }
    assert call["reasoning_effort"] == "low"
    assert call["messages"][-1] == {"role": "user", "content": "prompt"}


def test_groq_rate_limit_falls_back_to_openrouter() -> None:
    groq = FakeClient(error=FakeStatusError(429))
    openrouter = FakeClient(content=sample_report().model_dump_json())

    result, provider, attempts, cached = llm_service.generate_smog_report_detailed(
        "prompt", settings=make_settings(), clients={"groq": groq, "openrouter": openrouter}
    )

    assert provider == "openrouter"
    assert result == sample_report()
    assert attempts == [
        AttemptInfo(provider="groq", status="failed", detail="HTTP 429"),
        AttemptInfo(provider="groq-qwen", status="failed", detail="HTTP 429"),
        AttemptInfo(provider="openrouter", status="ok"),
    ]
    assert openrouter.completions.calls[0]["model"] == "openrouter/free"


def test_groq_timeout_falls_back_to_openrouter() -> None:
    groq = FakeClient(error=TimeoutError())
    openrouter = FakeClient(content=sample_report().model_dump_json())

    _, provider, attempts, cached = llm_service.generate_smog_report_detailed(
        "prompt", settings=make_settings(), clients={"groq": groq, "openrouter": openrouter}
    )

    assert provider == "openrouter"
    assert attempts[0] == AttemptInfo(
        provider="groq", status="failed", detail="request timed out"
    )


def test_invalid_json_falls_back_to_openrouter() -> None:
    groq = FakeClient(content="not-json")
    openrouter = FakeClient(content=sample_report().model_dump_json())

    _, provider, attempts, cached = llm_service.generate_smog_report_detailed(
        "prompt", settings=make_settings(), clients={"groq": groq, "openrouter": openrouter}
    )

    assert provider == "openrouter"
    assert attempts[0] == AttemptInfo(
        provider="groq", status="failed", detail="invalid JSON response"
    )


def test_empty_content_falls_back_to_openrouter() -> None:
    groq = FakeClient(content="")
    openrouter = FakeClient(content=sample_report().model_dump_json())

    _, provider, attempts, cached = llm_service.generate_smog_report_detailed(
        "prompt", settings=make_settings(), clients={"groq": groq, "openrouter": openrouter}
    )

    assert provider == "openrouter"
    assert attempts[0] == AttemptInfo(
        provider="groq", status="failed", detail="invalid response"
    )


def test_missing_groq_key_is_skipped() -> None:
    openrouter = FakeClient(content=sample_report().model_dump_json())

    _, provider, attempts, cached = llm_service.generate_smog_report_detailed(
        "prompt",
        settings=make_settings(groq_api_key=None),
        clients={"openrouter": openrouter},
    )

    assert provider == "openrouter"
    assert attempts == [
        AttemptInfo(provider="groq", status="skipped", detail="not configured"),
        AttemptInfo(provider="groq-qwen", status="skipped", detail="not configured"),
        AttemptInfo(provider="openrouter", status="ok"),
    ]


def test_openrouter_uses_json_object_with_max_tokens() -> None:
    groq = FakeClient(error=FakeStatusError(503))
    openrouter = FakeClient(content=sample_report().model_dump_json())

    _, provider, attempts, _ = llm_service.generate_smog_report_detailed(
        "prompt", settings=make_settings(), clients={"groq": groq, "openrouter": openrouter}
    )

    assert provider == "openrouter"
    assert attempts[-1] == AttemptInfo(provider="openrouter", status="ok")
    call = openrouter.completions.calls[0]
    assert call["response_format"] == {"type": "json_object"}
    assert call["max_tokens"] == 900
    assert "reasoning_effort" not in call


def test_openrouter_strips_markdown_fence() -> None:
    fenced = "```json\n" + sample_report().model_dump_json() + "\n```"
    groq = FakeClient(error=FakeStatusError(503))
    openrouter = FakeClient(content=fenced)

    report, provider, _, cached = llm_service.generate_smog_report_detailed(
        "prompt", settings=make_settings(), clients={"groq": groq, "openrouter": openrouter}
    )

    assert provider == "openrouter"
    assert cached is False
    assert report == sample_report()


def test_all_providers_fail_raises_with_attempts() -> None:
    groq = FakeClient(error=FakeStatusError(503))
    openrouter = FakeClient(error=FakeStatusError(500))

    with pytest.raises(llm_service.AllLLMProvidersFailedError) as excinfo:
        llm_service.generate_smog_report_detailed(
            "prompt", settings=make_settings(), clients={"groq": groq, "openrouter": openrouter}
        )

    assert excinfo.value.attempts == [
        AttemptInfo(provider="groq", status="failed", detail="HTTP 503"),
        AttemptInfo(provider="groq-qwen", status="failed", detail="HTTP 503"),
        AttemptInfo(provider="openrouter", status="failed", detail="HTTP 500"),
    ]
    assert "All LLM providers failed" in str(excinfo.value)


def test_both_keys_missing_raises() -> None:
    with pytest.raises(llm_service.AllLLMProvidersFailedError) as excinfo:
        llm_service.generate_smog_report_detailed(
            "prompt",
            settings=make_settings(groq_api_key=None, openrouter_api_key=None),
        )

    assert excinfo.value.attempts == [
        AttemptInfo(provider="groq", status="skipped", detail="not configured"),
        AttemptInfo(provider="groq-qwen", status="skipped", detail="not configured"),
        AttemptInfo(provider="openrouter", status="skipped", detail="not configured"),
    ]


def test_smog_report_accepts_ten_impact_justifications() -> None:
    data = sample_report().model_dump()
    data["impact_justifications"] = [
        {"recommendation": f"recommendation {index}", "why": "reduces exposure"}
        for index in range(10)
    ]

    report = SmogReport.model_validate(data)

    assert len(report.impact_justifications) == 10


def test_default_clients_use_groq_base_url(monkeypatch: pytest.MonkeyPatch) -> None:
    created: list[dict[str, Any]] = []

    class FactoryClient(FakeClient):
        def __init__(self, **kwargs: Any):
            created.append(kwargs)
            super().__init__(content=sample_report().model_dump_json())

    monkeypatch.setattr(llm_service, "OpenAI", lambda **kwargs: FactoryClient(**kwargs))

    _, provider, _ = llm_service.generate_smog_report("prompt", settings=make_settings())

    assert provider == "groq"
    assert created[0]["base_url"] == "https://api.groq.com/openai/v1"
    assert created[0]["api_key"] == "groq-key"
    assert created[0]["timeout"] == 20.0


def test_default_clients_use_openrouter_base_url(monkeypatch: pytest.MonkeyPatch) -> None:
    created: list[dict[str, Any]] = []

    class FactoryClient(FakeClient):
        def __init__(self, **kwargs: Any):
            created.append(kwargs)
            super().__init__(content=sample_report().model_dump_json())

    monkeypatch.setattr(llm_service, "OpenAI", lambda **kwargs: FactoryClient(**kwargs))

    _, provider, _ = llm_service.generate_smog_report(
        "prompt", settings=make_settings(groq_api_key=None)
    )

    assert provider == "openrouter"
    assert created[0]["base_url"] == "https://openrouter.ai/api/v1"
    assert created[0]["api_key"] == "openrouter-key"
    assert created[0]["timeout"] == 10.0

