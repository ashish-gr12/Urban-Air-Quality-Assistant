r"""Live smoke test for the Groq primary and OpenRouter fallback providers.

Run from ``backend/``:

    .\.venv\Scripts\python.exe smoke_test_llm.py

The script reads ``backend/.env`` but never prints API keys. It performs two
live checks:
1. Groq is used when configured and valid.
2. OpenRouter is used when the Groq key is overridden in memory with an
   invalid value. ``.env`` on disk is never modified.
"""

from __future__ import annotations

import os
import sys
import time
from pathlib import Path

from app.config import Settings
from app.llm_service import AllLLMProvidersFailedError, generate_smog_report, clear_llm_cache
from app.models import AnalyzeRequest, CookingFuel, Persona, RoutineSlot, SmogReport
from app.naqi import AqiCategory, NaqiResult
from app.prompts import build_smog_report_prompt
from app.services.aqi_providers import AqiReading

ENV_PATH = Path(__file__).with_name(".env")
INVALID_GROQ_KEY = "invalid_test_key"


def sample_prompt() -> str:
    request = AnalyzeRequest(
        city="Delhi",
        lat=28.6139,
        lon=77.2090,
        persona=Persona.daily_commuter,
        has_purifier=False,
        cooking_fuel=CookingFuel.lpg,
        sensitive_group=False,
    )
    reading = AqiReading(
        pm25=135.6,
        station="Anand Vihar, Delhi - DPCC",
        timestamp="2026-11-29T09:00:00Z",
        source="smoke-test",
        source_url="https://example.invalid",
    )
    naqi = NaqiResult(pm25=135.6, index=312, category=AqiCategory.very_poor)
    prompt = build_smog_report_prompt(request, reading, naqi)
    return f"{prompt}\nThe user is a daily commuter with no indoor air purifier."


def validate_report(report: SmogReport) -> list[str]:
    problems: list[str] = []
    if not report.summary.strip():
        problems.append("summary is empty")
    if not report.outdoor_recommendations:
        problems.append("outdoor_recommendations is empty")
    if not report.indoor_hacks:
        problems.append("indoor_hacks is empty")
    if not report.impact_justifications:
        problems.append("impact_justifications is empty")
    slots = {item.time_of_day for item in report.routine_planner}
    if len(report.routine_planner) != 3 or slots != set(RoutineSlot):
        problems.append("routine_planner must contain Morning, Midday, and Evening")
    return problems


def run_check(
    label: str,
    *,
    expected_provider: str,
    settings: Settings,
    prompt: str,
) -> bool:
    started = time.perf_counter()
    try:
        report, provider, _ = generate_smog_report(prompt, settings=settings)
    except AllLLMProvidersFailedError as exc:
        elapsed = time.perf_counter() - started
        details = ", ".join(
            f"{item.provider}={item.status}:{item.detail or 'ok'}"
            for item in exc.attempts
        )
        print(f"FAIL {label} in {elapsed:.2f}s: {exc} [{details}]")
        return False
    except Exception as exc:  # noqa: BLE001 - report unexpected failures
        elapsed = time.perf_counter() - started
        print(f"FAIL {label} in {elapsed:.2f}s: {exc.__class__.__name__}: {exc}")
        return False

    elapsed = time.perf_counter() - started
    problems = validate_report(report)
    if provider != expected_provider:
        problems.append(f"expected provider {expected_provider!r}, got {provider!r}")
    if not isinstance(report, SmogReport):
        problems.append(f"unexpected report type {type(report).__name__}")

    status = "PASS" if not problems else "FAIL"
    summary = " ".join(report.summary.split())
    print(f"{status} {label} in {elapsed:.2f}s")
    print(f"  provider: {provider}")
    print(f"  summary: {summary[:240]}")
    if problems:
        for problem in problems:
            print(f"  problem: {problem}")
        return False
    return True


def main() -> int:
    if not ENV_PATH.exists():
        print(f"FAIL missing env file: {ENV_PATH}")
        return 1

    prompt = sample_prompt()
    primary = Settings(_env_file=ENV_PATH)
    if not (primary.groq_api_key or "").strip():
        print("FAIL GROQ_API_KEY is not configured in backend/.env")
        return 1
    if not (primary.openrouter_api_key or "").strip():
        print("FAIL OPENROUTER_API_KEY is not configured in backend/.env")
        return 1

    print("Running live LLM smoke test (keys are never printed)...")
    clear_llm_cache()
    check_one = run_check(
        "Check 1 (Groq primary)",
        expected_provider="groq",
        settings=primary,
        prompt=prompt,
    )

    previous = os.environ.get("GROQ_API_KEY")
    os.environ["GROQ_API_KEY"] = INVALID_GROQ_KEY
    try:
        clear_llm_cache()
        fallback = Settings(_env_file=ENV_PATH)
        check_two = run_check(
            "Check 2 (OpenRouter fallback)",
            expected_provider="openrouter",
            settings=fallback,
            prompt=prompt,
        )
    finally:
        if previous is None:
            os.environ.pop("GROQ_API_KEY", None)
        else:
            os.environ["GROQ_API_KEY"] = previous

    print("RESULT:", "PASS" if check_one and check_two else "FAIL")
    return 0 if check_one and check_two else 1


if __name__ == "__main__":
    sys.exit(main())
