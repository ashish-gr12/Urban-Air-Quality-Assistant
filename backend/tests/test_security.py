"""Tests for HTTP security headers and CORS configuration."""

from fastapi.testclient import TestClient


def test_security_headers_are_present(client: TestClient) -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["referrer-policy"] == "strict-origin-when-cross-origin"


def test_cors_credentials_are_disabled(client: TestClient) -> None:
    response = client.options(
        "/health",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.status_code == 200
    assert response.headers.get("access-control-allow-credentials") != "true"
    assert response.headers.get("access-control-allow-methods") == "GET, POST, OPTIONS"
    assert "Content-Type" in response.headers.get("access-control-allow-headers", "")
