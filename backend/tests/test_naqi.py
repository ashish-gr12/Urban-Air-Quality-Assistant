"""Tests for CPCB NAQI PM2.5 math."""

import math

import pytest

from app.naqi import (
    AqiCategory,
    NaqiResult,
    classify_pm25,
    naqi_category,
    pm25_to_naqi,
)


@pytest.mark.parametrize(
    ("pm25", "expected_index", "expected_category"),
    [
        (0, 0, AqiCategory.good),
        (30, 50, AqiCategory.good),
        (60, 100, AqiCategory.satisfactory),
        (90, 200, AqiCategory.moderate),
        (120, 300, AqiCategory.poor),
        (250, 400, AqiCategory.very_poor),
        (500, 500, AqiCategory.severe),
    ],
)
def test_breakpoint_boundaries(
    pm25: float, expected_index: int, expected_category: AqiCategory
) -> None:
    result = classify_pm25(pm25)

    assert result.index == expected_index
    assert result.category is expected_category


@pytest.mark.parametrize(
    ("pm25", "expected_index"),
    [
        (15, 25),
        (45, 75),
        (75, 150),
        (105, 250),
        (185, 350),
        (375, 450),
    ],
)
def test_mid_segment_interpolation(pm25: float, expected_index: int) -> None:
    assert pm25_to_naqi(pm25) == expected_index


@pytest.mark.parametrize(
    ("pm25", "expected_index"),
    [
        (500.1, 500),
        (750, 500),
        (9999, 500),
    ],
)
def test_values_above_max_are_clamped(pm25: float, expected_index: int) -> None:
    assert pm25_to_naqi(pm25) == expected_index


@pytest.mark.parametrize(
    ("index", "expected_category"),
    [
        (0, AqiCategory.good),
        (50, AqiCategory.good),
        (51, AqiCategory.satisfactory),
        (100, AqiCategory.satisfactory),
        (101, AqiCategory.moderate),
        (200, AqiCategory.moderate),
        (201, AqiCategory.poor),
        (300, AqiCategory.poor),
        (301, AqiCategory.very_poor),
        (400, AqiCategory.very_poor),
        (401, AqiCategory.severe),
        (500, AqiCategory.severe),
        (600, AqiCategory.severe),
    ],
)
def test_category_thresholds(index: int, expected_category: AqiCategory) -> None:
    assert naqi_category(index) is expected_category


def test_category_labels_are_human_readable() -> None:
    assert AqiCategory.good.value == "Good"
    assert AqiCategory.satisfactory.value == "Satisfactory"
    assert AqiCategory.moderate.value == "Moderate"
    assert AqiCategory.poor.value == "Poor"
    assert AqiCategory.very_poor.value == "Very Poor"
    assert AqiCategory.severe.value == "Severe"


def test_classify_returns_rounded_concentration() -> None:
    result = classify_pm25(45.6789)

    assert isinstance(result, NaqiResult)
    assert result.pm25 == 45.68
    assert result.index == 76
    assert result.category is AqiCategory.satisfactory
    assert result.category_label == "Satisfactory"


@pytest.mark.parametrize("pm25", [-1, -0.01])
def test_negative_concentration_is_rejected(pm25: float) -> None:
    with pytest.raises(ValueError):
        pm25_to_naqi(pm25)


@pytest.mark.parametrize("pm25", [math.nan, math.inf, -math.inf])
def test_non_finite_concentration_is_rejected(pm25: float) -> None:
    with pytest.raises(ValueError):
        pm25_to_naqi(pm25)


@pytest.mark.parametrize("pm25", ["45", None, True])
def test_non_numeric_concentration_is_rejected(pm25: object) -> None:
    with pytest.raises(TypeError):
        pm25_to_naqi(pm25)  # type: ignore[arg-type]


def test_negative_index_is_rejected() -> None:
    with pytest.raises(ValueError):
        naqi_category(-1)


def test_non_finite_index_is_rejected() -> None:
    with pytest.raises(ValueError):
        naqi_category(math.inf)
