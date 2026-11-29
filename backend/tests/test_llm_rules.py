"""Tests for the deterministic rule-based smog report."""

from app.llm_rules import build_rule_based_advice
from app.models import AnalyzeRequest, CookingFuel, Persona
from app.naqi import classify_pm25
from app.services.aqi_providers import AqiReading


def make_request(**overrides: object) -> AnalyzeRequest:
    values: dict[str, object] = {
        "city": "Delhi",
        "lat": 28.6139,
        "lon": 77.2090,
        "persona": Persona.daily_commuter,
        "has_purifier": True,
        "cooking_fuel": CookingFuel.lpg,
        "sensitive_group": False,
    }
    values.update(overrides)
    return AnalyzeRequest(**values)


def make_reading(pm25: float = 187.4) -> AqiReading:
    return AqiReading(
        pm25=pm25,
        station="Anand Vihar, Delhi - DPCC",
        timestamp="2026-11-29T06:00:00Z",
        source="OpenAQ v3",
        source_url="https://explore.openaq.org/locations/8118",
    )


def test_rule_based_report_covers_all_slots() -> None:
    reading = make_reading()
    report = build_rule_based_advice(make_request(), reading, classify_pm25(reading.pm25))

    assert len(report.routine_planner) == 3
    assert {slot.time_of_day for slot in report.routine_planner} == {
        "Morning",
        "Midday",
        "Evening",
    }
    assert "Very Poor" in report.summary
    assert "NAQI 352" in report.summary
    assert "OpenAQ v3" in report.summary


def test_rule_based_report_handles_solid_fuel_and_sensitive_group() -> None:
    reading = make_reading()
    request = make_request(cooking_fuel=CookingFuel.wood, sensitive_group=True)
    report = build_rule_based_advice(request, reading, classify_pm25(reading.pm25))

    assert any("wood" in item for item in report.indoor_hacks)
    assert any("Sensitive group" in item for item in report.outdoor_recommendations)
    justifications = [item.recommendation for item in report.impact_justifications]
    assert "Switching away from solid-fuel cooking" in justifications
    assert "Extra precautions for sensitive groups" in justifications


def test_rule_based_report_good_air_keeps_normal_routine() -> None:
    reading = make_reading(pm25=10.0)
    report = build_rule_based_advice(make_request(), reading, classify_pm25(reading.pm25))

    assert "Good" in report.summary
    assert "normal outdoor activity is safe" in " ".join(report.outdoor_recommendations)
    assert "normal morning routine" in report.routine_planner[0].swap


def test_rule_based_report_adapts_to_purifier_availability() -> None:
    reading = make_reading()
    naqi = classify_pm25(reading.pm25)

    with_purifier = build_rule_based_advice(
        make_request(has_purifier=True), reading, naqi
    )
    without_purifier = build_rule_based_advice(
        make_request(has_purifier=False), reading, naqi
    )

    assert any("HEPA purifier" in item for item in with_purifier.indoor_hacks)
    assert any("Set up one clean room" in item for item in without_purifier.indoor_hacks)
