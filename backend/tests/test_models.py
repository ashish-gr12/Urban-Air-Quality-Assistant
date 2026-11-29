"""Request model validation tests."""

import pytest
from pydantic import ValidationError

from app.models import AnalyzeRequest, CookingFuel, Persona


def valid_payload(**overrides: object) -> dict[str, object]:
    payload: dict[str, object] = {
        "city": "Delhi",
        "lat": 28.6139,
        "lon": 77.2090,
        "persona": "daily_commuter",
        "has_purifier": True,
        "cooking_fuel": "lpg",
        "sensitive_group": False,
    }
    payload.update(overrides)
    return payload


def test_valid_request_parses() -> None:
    request = AnalyzeRequest(**valid_payload())

    assert request.city == "Delhi"
    assert request.persona is Persona.daily_commuter
    assert request.cooking_fuel is CookingFuel.lpg
    assert request.has_purifier is True


def test_city_is_stripped() -> None:
    request = AnalyzeRequest(**valid_payload(city="  Delhi  "))

    assert request.city == "Delhi"


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("lat", 90.0001),
        ("lat", -90.0001),
        ("lon", 180.0001),
        ("lon", -180.0001),
    ],
)
def test_coordinates_out_of_range_are_rejected(field: str, value: float) -> None:
    with pytest.raises(ValidationError):
        AnalyzeRequest(**valid_payload(**{field: value}))


def test_blank_city_is_rejected() -> None:
    with pytest.raises(ValidationError):
        AnalyzeRequest(**valid_payload(city="   "))


def test_unknown_persona_is_rejected() -> None:
    with pytest.raises(ValidationError):
        AnalyzeRequest(**valid_payload(persona="astronaut"))


def test_unknown_cooking_fuel_is_rejected() -> None:
    with pytest.raises(ValidationError):
        AnalyzeRequest(**valid_payload(cooking_fuel="plutonium"))


def test_extra_fields_are_rejected() -> None:
    with pytest.raises(ValidationError):
        AnalyzeRequest(**valid_payload(unexpected="nope"))
