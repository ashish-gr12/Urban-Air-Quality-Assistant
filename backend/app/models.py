"""Pydantic request models for the analysis endpoint."""

from enum import Enum

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)

from .naqi import AqiCategory


class Persona(str, Enum):
    """Lifestyle personas used to tailor recommendations."""

    daily_commuter = "daily_commuter"
    work_from_home = "work_from_home"
    family_with_kids_or_elderly = "family_with_kids_or_elderly"
    outdoor_worker_runner = "outdoor_worker_runner"


class CookingFuel(str, Enum):
    """Primary indoor cooking fuel."""

    lpg = "lpg"
    piped_gas = "piped_gas"
    electric = "electric"
    wood = "wood"
    coal = "coal"
    kerosene = "kerosene"
    biomass = "biomass"
    other = "other"


class OutdoorWindow(str, Enum):
    """Main daily outdoor exposure window."""

    morning = "morning"
    afternoon = "afternoon"
    evening = "evening"
    flexible = "flexible"


class AnalyzeRequest(BaseModel):
    """Payload accepted by ``POST /api/analyze``."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    city: str = Field(..., min_length=1, max_length=120, examples=["Delhi"])
    lat: float = Field(..., ge=-90, le=90, examples=[28.6139])
    lon: float = Field(..., ge=-180, le=180, examples=[77.2090])
    persona: Persona
    has_purifier: bool = False
    cooking_fuel: CookingFuel = CookingFuel.lpg
    cross_ventilation: bool = False
    sensitive_group: bool = False
    outdoor_window: OutdoorWindow | None = None

    @field_validator("city")
    @classmethod
    def city_must_not_be_blank(cls, value: str) -> str:
        """Validate that the city is not blank."""
        if not value.strip():
            raise ValueError("city must not be blank")
        return value


class RoutineSlot(str, Enum):
    """The three parts of the day covered by the routine planner."""

    morning = "Morning"
    midday = "Midday"
    evening = "Evening"


class RoutineSwap(BaseModel):
    """One time-of-day routine substitution."""

    model_config = ConfigDict(extra="forbid")

    time_of_day: RoutineSlot
    original: str = Field(..., min_length=1, max_length=400)
    swap: str = Field(..., min_length=1, max_length=400)
    reason: str = Field(..., min_length=1, max_length=400)


class ImpactJustification(BaseModel):
    """Why a recommendation matters for the user's exposure."""

    model_config = ConfigDict(extra="forbid")

    recommendation: str = Field(..., min_length=1, max_length=400)
    why: str = Field(..., min_length=1, max_length=600)


class SmogReport(BaseModel):
    """Structured smog report returned by an LLM or the rule-based fallback."""

    model_config = ConfigDict(extra="forbid")

    summary: str = Field(..., min_length=1, max_length=1200)
    outdoor_recommendations: list[str] = Field(..., min_length=1, max_length=12)
    indoor_hacks: list[str] = Field(..., min_length=1, max_length=12)
    routine_planner: list[RoutineSwap] = Field(..., min_length=3, max_length=3)
    impact_justifications: list[ImpactJustification] = Field(..., min_length=1, max_length=12)

    @model_validator(mode="after")
    def routine_planner_covers_all_slots(self) -> "SmogReport":
        """Validate that all routine slots are covered."""
        slots = {item.time_of_day for item in self.routine_planner}
        if slots != set(RoutineSlot):
            raise ValueError(
                "routine_planner must include Morning, Midday, and Evening exactly once"
            )
        return self


class LocationInfo(BaseModel):
    """Echo of the requested location."""

    city: str
    lat: float
    lon: float


class LocationResult(BaseModel):
    """A location returned by the autocomplete endpoint."""

    label: str
    city: str
    state: str | None = None
    district: str | None = None
    lat: float
    lon: float


class AqiInfo(BaseModel):
    """Normalized air-quality reading plus its CPCB classification."""

    pm25: float
    naqi: int
    category: AqiCategory
    station: str
    timestamp: str
    source: str
    source_url: str


class AttemptInfo(BaseModel):
    """One tier's outcome in the fallback chain."""

    provider: str
    status: str
    detail: str | None = None


class AnalyzeMeta(BaseModel):
    """Provenance and diagnostics for an analysis response."""

    fallback_used: bool
    attempts: list[AttemptInfo]
    aqi_cached: bool = False
    advice_cached: bool = False
    llm_attempts: list[AttemptInfo]
    llm_fallback_used: bool
    llm_failure_reason: str | None = None


class AnalyzeResponse(BaseModel):
    """Full response returned by ``POST /api/analyze``."""

    location: LocationInfo
    aqi_report: AqiInfo
    recommendations: SmogReport
    llm_provider: str
    meta: AnalyzeMeta
