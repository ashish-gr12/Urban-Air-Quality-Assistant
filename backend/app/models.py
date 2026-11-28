"""Pydantic request models for the analysis endpoint."""

from enum import Enum

from pydantic import BaseModel, ConfigDict, Field, field_validator


class Persona(str, Enum):
    """Lifestyle personas used to tailor recommendations."""

    student = "student"
    office_worker = "office_worker"
    parent = "parent"
    senior = "senior"
    fitness_enthusiast = "fitness_enthusiast"
    outdoor_worker = "outdoor_worker"
    other = "other"


class CookingFuel(str, Enum):
    """Primary indoor cooking fuel."""

    lpg = "lpg"
    piped_gas = "piped_gas"
    electric = "electric"
    wood = "wood"
    coal = "coal"
    kerosene = "kerosene"
    other = "other"


class AnalyzeRequest(BaseModel):
    """Payload accepted by ``POST /api/analyze``."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    city: str = Field(..., min_length=1, max_length=120, examples=["Delhi"])
    lat: float = Field(..., ge=-90, le=90, examples=[28.6139])
    lon: float = Field(..., ge=-180, le=180, examples=[77.2090])
    persona: Persona
    has_purifier: bool = False
    cooking_fuel: CookingFuel = CookingFuel.lpg
    sensitive_group: bool = False

    @field_validator("city")
    @classmethod
    def city_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("city must not be blank")
        return value
