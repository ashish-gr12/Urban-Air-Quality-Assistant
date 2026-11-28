"""Gemini-backed advice generation with a deterministic rule-based fallback.

The primary path uses google-genai with a Pydantic ``response_schema`` and
``response_mime_type="application/json"`` so the model returns validated
structured advice. If the API key is missing, the call fails, or the response
cannot be validated, a deterministic rule-based generator keeps the app usable.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from google import genai
from google.genai import types

from ..config import Settings, get_settings
from ..models import (
    Advice,
    AnalyzeRequest,
    CookingFuel,
    ImpactJustification,
    Persona,
    RoutineSlot,
    RoutineSwap,
)
from ..naqi import AqiCategory, NaqiResult
from ..prompts import build_advice_prompt
from .aqi_providers import AqiReading

SOLID_FUELS = {CookingFuel.wood, CookingFuel.coal, CookingFuel.kerosene}


@dataclass(frozen=True)
class AdviceResult:
    """Generated advice plus provenance metadata."""

    advice: Advice
    generated_by: str  # "gemini" | "rule-based"
    fallback_reason: str | None = None


def _safe_reason(exc: Exception) -> str:
    """Return a short, token-free reason for falling back."""

    if isinstance(exc, (ValueError, TypeError)):
        message = str(exc).replace("\n", " ").strip()
        return f"{exc.__class__.__name__}: {message}"[:200]
    return exc.__class__.__name__


_OUTDOOR_BY_CATEGORY: dict[AqiCategory, list[str]] = {
    AqiCategory.good: [
        "Air quality is good today; normal outdoor activity is safe.",
        "Open windows briefly to refresh indoor air.",
    ],
    AqiCategory.satisfactory: [
        "Air is acceptable; limit very long or strenuous outdoor activity.",
        "Sensitive people should watch for coughing or eye irritation.",
    ],
    AqiCategory.moderate: [
        "Reduce prolonged outdoor exertion, especially in the afternoon and evening.",
        "Wear a well-fitted N95 if you must stay outdoors for long.",
    ],
    AqiCategory.poor: [
        "Avoid outdoor exercise and long commutes where possible.",
        "Wear an N95 outdoors and keep windows closed during peak smog.",
    ],
    AqiCategory.very_poor: [
        "Stay indoors and go out only for essential errands.",
        "Use a fitted N95 outdoors and run a purifier in your main room.",
    ],
    AqiCategory.severe: [
        "Avoid going outdoors; treat this as an emergency air-quality day.",
        "If you must go out, use a fitted N95 and keep exposure brief.",
    ],
}

_PERSONA_NOTES: dict[Persona, str] = {
    Persona.student: "Students: prefer the school bus or carpool and skip outdoor sports today.",
    Persona.office_worker: "Office workers: mask up for the commute and keep office windows closed.",
    Persona.parent: "Parents: keep children indoors and avoid outdoor play during smog peaks.",
    Persona.senior: "Seniors: limit outdoor time and keep medicines within reach.",
    Persona.fitness_enthusiast: "Fitness enthusiasts: move workouts indoors; high breathing rates raise exposure.",
    Persona.outdoor_worker: "Outdoor workers: take breaks in filtered air and use an N95 during shifts.",
    Persona.other: "Plan essential outdoor trips for when the air is least polluted.",
}

_SEVERITY_RANK: dict[AqiCategory, int] = {
    AqiCategory.good: 0,
    AqiCategory.satisfactory: 1,
    AqiCategory.moderate: 2,
    AqiCategory.poor: 3,
    AqiCategory.very_poor: 4,
    AqiCategory.severe: 5,
}


def _morning_swap(rank: int) -> tuple[str, str]:
    if rank <= 1:
        return ("Keep your normal morning routine; no change needed.", "Air is relatively clean right now.")
    if rank == 2:
        return ("Shift your walk indoors and mask up for the commute.", "Morning PM2.5 is elevated.")
    if rank <= 4:
        return ("Skip the morning walk; mask up for the commute and keep windows closed.", "Outdoor PM2.5 is high.")
    return ("Stay indoors; work or study from home if possible.", "Severe PM2.5 makes outdoor exposure risky.")


def _midday_swap(rank: int) -> tuple[str, str]:
    if rank <= 1:
        return ("A normal lunch break outdoors is fine.", "Air quality is acceptable.")
    if rank == 2:
        return ("Take lunch indoors and batch your errands.", "Prolonged outdoor time adds exposure.")
    if rank <= 4:
        return ("Stay indoors for lunch and postpone non-essential errands.", "PM2.5 remains high through midday.")
    return ("Remain indoors and avoid all non-essential trips.", "Severe smog affects the whole day.")


def _evening_swap(rank: int) -> tuple[str, str]:
    if rank <= 1:
        return ("Enjoy your usual evening activity.", "Air quality is acceptable.")
    if rank == 2:
        return ("Move exercise indoors and keep outdoor time short.", "Evening PM2.5 often rises.")
    if rank <= 4:
        return ("Cancel outdoor exercise; do an indoor workout with windows closed.", "Peak smog raises your inhaled dose.")
    return ("No outdoor activity; keep the purifier running in your main room.", "Severe PM2.5 is unsafe for exertion.")


def build_rule_based_advice(
    request: AnalyzeRequest,
    reading: AqiReading,
    naqi: NaqiResult,
) -> Advice:
    """Deterministic advice used when Gemini is unavailable or invalid."""

    category = naqi.category
    rank = _SEVERITY_RANK[category]

    outdoor = list(_OUTDOOR_BY_CATEGORY[category])
    outdoor.append(_PERSONA_NOTES[request.persona])

    indoor: list[str] = []
    if request.has_purifier:
        indoor.append("Run the HEPA purifier in the room you use most, with doors and windows closed.")
    else:
        indoor.append("Set up one clean room with a purifier if possible; otherwise keep windows shut and use damp cloths.")
    if request.cooking_fuel in SOLID_FUELS:
        indoor.append(
            f"Avoid burning {request.cooking_fuel.value} indoors today; use LPG or electric cooking, or ventilate strongly."
        )
    else:
        indoor.append("Run the kitchen exhaust while cooking and avoid high-heat frying during smog peaks.")
    indoor.append("Close windows during peak smog and ventilate briefly when the air clears.")

    if request.sensitive_group:
        outdoor.append("Sensitive group: carry reliever medication or an inhaler and avoid outdoor exertion.")
        indoor.append("Sensitive group: monitor symptoms and seek medical help if wheezing or breathlessness worsens.")

    morning_swap, morning_reason = _morning_swap(rank)
    midday_swap, midday_reason = _midday_swap(rank)
    evening_swap, evening_reason = _evening_swap(rank)

    routine_planner = [
        RoutineSwap(
            time_of_day=RoutineSlot.morning,
            original="Morning walk, school run, or commute",
            swap=morning_swap,
            reason=morning_reason,
        ),
        RoutineSwap(
            time_of_day=RoutineSlot.midday,
            original="Outdoor lunch break or errands",
            swap=midday_swap,
            reason=midday_reason,
        ),
        RoutineSwap(
            time_of_day=RoutineSlot.evening,
            original="Evening walk, play, or outdoor exercise",
            swap=evening_swap,
            reason=evening_reason,
        ),
    ]

    justifications = [
        ImpactJustification(
            recommendation="Wearing a well-fitted N95 outdoors",
            why="A fitted N95 filters a large share of fine PM2.5 particles that drive winter smog.",
        ),
        ImpactJustification(
            recommendation="Keeping windows closed during smog peaks",
            why="Closing windows stops outdoor PM2.5 from pushing indoor concentrations higher.",
        ),
        ImpactJustification(
            recommendation="Running a HEPA purifier in one room",
            why="A single clean room lowers the PM2.5 dose for the people who spend the most time there.",
        ),
        ImpactJustification(
            recommendation="Rescheduling strenuous outdoor exercise",
            why="Exercise increases breathing rate and therefore the amount of PM2.5 inhaled.",
        ),
    ]
    if request.cooking_fuel in SOLID_FUELS:
        justifications.append(
            ImpactJustification(
                recommendation="Switching away from solid-fuel cooking",
                why="Wood, coal, and kerosene add indoor PM2.5 on top of outdoor smog.",
            )
        )
    if request.sensitive_group:
        justifications.append(
            ImpactJustification(
                recommendation="Extra precautions for sensitive groups",
                why="Children, older adults, pregnant people, and those with heart or lung conditions are hit harder by the same PM2.5 level.",
            )
        )

    summary = (
        f"{category.value} air quality (NAQI {naqi.index}) from {reading.source}. "
        f"PM2.5 is {reading.pm25} ug/m3 at {reading.station}."
    )

    return Advice(
        summary=summary,
        outdoor_recommendations=outdoor,
        indoor_hacks=indoor,
        routine_planner=routine_planner,
        impact_justifications=justifications,
    )


async def generate_advice(
    request: AnalyzeRequest,
    reading: AqiReading,
    naqi: NaqiResult,
    settings: Settings | None = None,
    client: Any | None = None,
) -> AdviceResult:
    """Generate structured advice via Gemini, falling back to rules on failure."""

    resolved = settings or get_settings()
    api_key = (resolved.gemini_api_key or "").strip()

    if not api_key:
        return AdviceResult(
            advice=build_rule_based_advice(request, reading, naqi),
            generated_by="rule-based",
            fallback_reason="GEMINI_API_KEY is not configured",
        )

    try:
        gemini_client = client or genai.Client(api_key=api_key)
        response = await gemini_client.aio.models.generate_content(
            model=resolved.gemini_model,
            contents=build_advice_prompt(request, reading, naqi),
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=Advice,
                temperature=0.4,
            ),
        )

        parsed = getattr(response, "parsed", None)
        if parsed is None:
            parsed = Advice.model_validate_json(getattr(response, "text", ""))
        elif not isinstance(parsed, Advice):
            parsed = Advice.model_validate(parsed)

        return AdviceResult(advice=parsed, generated_by="gemini")
    except Exception as exc:  # noqa: BLE001 - never fail the request on advice
        return AdviceResult(
            advice=build_rule_based_advice(request, reading, naqi),
            generated_by="rule-based",
            fallback_reason=_safe_reason(exc),
        )
