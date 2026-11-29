"""Tests for location autocomplete."""

from fastapi.testclient import TestClient


def test_locations_search_returns_matching_locations(client: TestClient) -> None:
    response = client.get("/api/locations", params={"q": "del"})

    assert response.status_code == 200
    data = response.json()
    assert any(item["name"] == "Delhi" for item in data)
    assert all(set(item) == {"name", "lat", "lon"} for item in data)


def test_locations_blank_query_returns_empty_list(client: TestClient) -> None:
    response = client.get("/api/locations", params={"q": "   "})

    assert response.status_code == 200
    assert response.json() == []


def test_locations_limit_is_respected(client: TestClient) -> None:
    response = client.get("/api/locations", params={"q": "a", "limit": 2})

    assert response.status_code == 200
    assert len(response.json()) <= 2