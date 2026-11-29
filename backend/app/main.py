"""FastAPI application entrypoint."""

import asyncio

from fastapi import FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware

from . import llm_rules, llm_service
from .config import get_settings
from .models import (
    AnalyzeMeta,
    AnalyzeRequest,
    AnalyzeResponse,
    AqiInfo,
    AttemptInfo,
    LocationInfo,
    LocationSuggestion,
)
from .naqi import classify_pm25
from . import locations
from .prompts import build_smog_report_prompt
from .services import aqi_providers


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Live air quality analysis with personalized smog-safe advice.",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health", tags=["meta"], summary="Service health check")
    async def health() -> dict[str, str]:
        return {
            "status": "ok",
            "service": settings.app_name,
            "version": settings.app_version,
            "environment": settings.environment,
        }

    @app.get(
        "/api/locations",
        response_model=list[LocationSuggestion],
        tags=["locations"],
        summary="Search common Indian locations for intake autocomplete",
    )
    async def search_locations(
        q: str = Query(default="", max_length=120),
        limit: int = Query(default=8, ge=1, le=20),
    ) -> list[LocationSuggestion]:
        query = q.strip().lower()
        if not query:
            return []

        matches = [
            LocationSuggestion(**location)
            for location in locations.INDIAN_LOCATIONS
            if query in location["name"].lower()
        ]
        return matches[:limit]

    @app.post(
        "/api/analyze",
        response_model=AnalyzeResponse,
        tags=["analysis"],
        summary="Analyze air quality and generate smog-safe advice",
    )
    async def analyze(request: AnalyzeRequest) -> AnalyzeResponse:
        try:
            fetched = await aqi_providers.fetch_aqi_with_fallback(
                request.city, request.lat, request.lon
            )
        except aqi_providers.AllProvidersFailedError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail={
                    "message": "All air-quality providers failed. Please try again shortly.",
                    "attempts": [
                        f"{attempt.provider}:{attempt.status}"
                        for attempt in exc.attempts
                    ],
                },
            ) from exc

        reading = fetched.reading
        naqi = classify_pm25(reading.pm25)
        prompt = build_smog_report_prompt(request, reading, naqi)

        llm_failure_reason: str | None = None
        advice_cached = False
        try:
            report, llm_provider, llm_attempts, advice_cached = await asyncio.to_thread(
                llm_service.generate_smog_report_detailed,
                prompt,
                city=request.city,
                aqi_category=naqi.category,
                persona=request.persona,
                outdoor_window=request.outdoor_window,
                has_purifier=request.has_purifier,
                cooking_fuel=request.cooking_fuel,
                cross_ventilation=request.cross_ventilation,
                sensitive_group=request.sensitive_group,
            )
        except llm_service.AllLLMProvidersFailedError as exc:
            report = llm_rules.build_rule_based_advice(request, reading, naqi)
            llm_provider = "rule-based"
            llm_attempts = exc.attempts
            llm_failure_reason = str(exc)
            advice_cached = False

        return AnalyzeResponse(
            location=LocationInfo(
                city=request.city,
                lat=request.lat,
                lon=request.lon,
            ),
            aqi_report=AqiInfo(
                pm25=reading.pm25,
                naqi=naqi.index,
                category=naqi.category,
                station=reading.station,
                timestamp=reading.timestamp,
                source=reading.source,
                source_url=reading.source_url,
            ),
            recommendations=report,
            llm_provider=llm_provider,
            meta=AnalyzeMeta(
                fallback_used=fetched.fallback_used,
                attempts=[
                    AttemptInfo(
                        provider=attempt.provider,
                        status=attempt.status,
                        detail=attempt.detail,
                    )
                    for attempt in fetched.attempts
                ],
                aqi_cached=fetched.cached,
                advice_cached=advice_cached,
                llm_attempts=llm_attempts,
                llm_fallback_used=llm_provider != "groq",
                llm_failure_reason=llm_failure_reason,
            ),
        )

    return app


app = create_app()
