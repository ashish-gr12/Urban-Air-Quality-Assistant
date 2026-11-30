"""CPCB National Air Quality Index (NAQI) math for PM2.5.

India's Central Pollution Control Board (CPCB) converts a pollutant
concentration into a 0-500 sub-index using piecewise-linear interpolation
between concentration breakpoints. This module implements the PM2.5
sub-index, which is the dominant pollutant during winter smog episodes.

Reference breakpoints (PM2.5, 24-hour average, ug/m3 -> NAQI):
    0-30    -> 0-50
    30-60   -> 50-100
    60-90   -> 100-200
    90-120  -> 200-300
    120-250 -> 300-400
    250-500 -> 400-500

The breakpoints are treated as continuous so there are no integer gaps.
"""

import math
from dataclasses import dataclass
from enum import Enum

NAQI_MIN = 0
NAQI_MAX = 500


class AqiCategory(str, Enum):
    """CPCB NAQI categories with their display labels."""

    good = "Good"
    satisfactory = "Satisfactory"
    moderate = "Moderate"
    poor = "Poor"
    very_poor = "Very Poor"
    severe = "Severe"


# (pm25_low, pm25_high, index_low, index_high)
PM25_BREAKPOINTS: tuple[tuple[float, float, int, int], ...] = (
    (0.0, 30.0, 0, 50),
    (30.0, 60.0, 50, 100),
    (60.0, 90.0, 100, 200),
    (90.0, 120.0, 200, 300),
    (120.0, 250.0, 300, 400),
    (250.0, 500.0, 400, 500),
)

# (inclusive upper index bound, category)
CATEGORY_THRESHOLDS: tuple[tuple[int, AqiCategory], ...] = (
    (50, AqiCategory.good),
    (100, AqiCategory.satisfactory),
    (200, AqiCategory.moderate),
    (300, AqiCategory.poor),
    (400, AqiCategory.very_poor),
    (500, AqiCategory.severe),
)


@dataclass(frozen=True)
class NaqiResult:
    """Result of converting a PM2.5 concentration to a CPCB NAQI sub-index."""

    pm25: float
    index: int
    category: AqiCategory

    @property
    def category_label(self) -> str:
        """Return the category label."""
        return self.category.value


def _validate_concentration(pm25: float) -> float:
    if isinstance(pm25, bool) or not isinstance(pm25, (int, float)):
        raise TypeError("pm25 must be a number")
    value = float(pm25)
    if not math.isfinite(value):
        raise ValueError("pm25 must be a finite number")
    if value < 0:
        raise ValueError("pm25 must be non-negative")
    return value


def pm25_to_naqi(pm25: float) -> int:
    """Convert a PM2.5 concentration (ug/m3) to a CPCB NAQI sub-index (0-500)."""
    value = _validate_concentration(pm25)

    if value >= NAQI_MAX:
        return NAQI_MAX

    for conc_low, conc_high, index_low, index_high in PM25_BREAKPOINTS:
        if conc_low <= value <= conc_high:
            index = index_low + (index_high - index_low) * (value - conc_low) / (
                conc_high - conc_low
            )
            return int(round(index))

    # Unreachable for finite values in [0, 500); kept for defensive completeness.
    return NAQI_MAX


def naqi_category(index: int) -> AqiCategory:
    """Map a NAQI index to its CPCB category."""
    if isinstance(index, bool) or not isinstance(index, (int, float)):
        raise TypeError("index must be a number")
    if not math.isfinite(float(index)):
        raise ValueError("index must be a finite number")
    if index < NAQI_MIN:
        raise ValueError("index must be non-negative")

    for upper, category in CATEGORY_THRESHOLDS:
        if index <= upper:
            return category
    return AqiCategory.severe


def classify_pm25(pm25: float) -> NaqiResult:
    """Return the full NAQI classification for a PM2.5 concentration."""
    value = _validate_concentration(pm25)
    index = pm25_to_naqi(value)
    return NaqiResult(pm25=round(value, 2), index=index, category=naqi_category(index))
