"""Prompt construction for the LLM smog report generator."""

from __future__ import annotations

from .models import AnalyzeRequest
from .naqi import NaqiResult
from .services.aqi_providers import AqiReading

_JSON_SCHEMA = """{
  "summary": "string",
  "outdoor_recommendations": ["string"],
  "indoor_hacks": ["string"],
  "routine_planner": [
    {"time_of_day": "Morning", "original": "string", "swap": "string", "reason": "string"},
    {"time_of_day": "Midday", "original": "string", "swap": "string", "reason": "string"},
    {"time_of_day": "Evening", "original": "string", "swap": "string", "reason": "string"}
  ],
  "impact_justifications": [
    {"recommendation": "string", "why": "string"}
  ]
}"""


def build_smog_report_prompt(
    request: AnalyzeRequest,
    reading: AqiReading,
    naqi: NaqiResult,
) -> str:
    """Build a grounded, India-specific prompt for structured advice."""

    return f"""You are an air-quality and public-health assistant for winter smog in India.
Create practical, non-medical guidance for one person based on the live data below.

LIVE AIR QUALITY
- City: {request.city}
- Coordinates: {request.lat}, {request.lon}
- PM2.5: {reading.pm25} ug/m3
- CPCB NAQI: {naqi.index} ({naqi.category.value})
- Station: {reading.station}
- Observed at: {reading.timestamp}
- Source: {reading.source}

USER PROFILE
- Lifestyle persona: {request.persona.value}
- Main outdoor window: {request.outdoor_window.value if request.outdoor_window else "not specified"}
- Cross-ventilation at home: {"yes" if request.cross_ventilation else "no"}
- Has an indoor air purifier: {"yes" if request.has_purifier else "no"}
- Primary cooking fuel: {request.cooking_fuel.value}
- In a sensitive group (child, elderly, pregnant, asthma/heart/lung condition): {"yes" if request.sensitive_group else "no"}

INSTRUCTIONS
1. Ground every recommendation in the PM2.5/NAQI values above. Do not invent data.
2. Be specific and actionable for an Indian household. Mention masks, windows, purifiers,
   commuting, exercise, and cooking only where relevant.
3. Avoid medical diagnosis or dosage advice. For severe symptoms, advise seeing a doctor.
4. The routine_planner must contain exactly three entries, one each for
   "Morning", "Midday", and "Evening", each with an original routine, a smog-safe swap,
   and a short reason.
5. impact_justifications must explain why the key recommendations reduce PM2.5 exposure.
6. Keep language calm, clear, and free of jargon. Return only a single JSON object
   matching this exact schema, with no markdown fences or extra keys.
7. Aim for exactly 3 concise items in outdoor_recommendations, indoor_hacks, and
   impact_justifications; keep every string under 120 characters.

{_JSON_SCHEMA}
"""


build_advice_prompt = build_smog_report_prompt
