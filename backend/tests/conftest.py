"""Shared pytest fixtures."""

import pytest
from fastapi.testclient import TestClient

from app import llm_service
from app.main import app
from app.services import aqi_providers


@pytest.fixture
def client() -> TestClient:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(autouse=True)
def clear_backend_caches() -> None:
    aqi_providers.clear_aqi_cache()
    llm_service.clear_llm_cache()
    limiter = getattr(app.state, "analyze_rate_limiter", None)
    if limiter is not None:
        limiter.reset()
    yield
    aqi_providers.clear_aqi_cache()
    llm_service.clear_llm_cache()
    if limiter is not None:
        limiter.reset()
