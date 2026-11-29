"""FastAPI application entrypoint."""

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .models import (
    AnalyzeMeta,
    AnalyzeRequest,
    AnalyzeResponse,
    AqiInfo,
    AttemptInfo,
    LocationInfo,
)
from .naqi import classify_pm25
from .services import aqi_providers, gemini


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

    @app.post(
        "/api/analyze",
        response_model=AnalyzeResponse,
        tags=["analysis"],
        summary="Analyze air quality and generate smog-safe advice",
    )
    async def analyze(request: AnalyzeRequest) -> AnalyzeResponse:
        try:
            fetched = await aqi_providers.fetch_air_quality(request.lat, request.lon)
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
        advice_result = await gemini.generate_advice(request, reading, naqi)

        return AnalyzeResponse(
            location=LocationInfo(
                city=request.city,
                lat=request.lat,
                lon=request.lon,
            ),
            aqi=AqiInfo(
                pm25=reading.pm25,
                naqi=naqi.index,
                category=naqi.category,
                station=reading.station,
                timestamp=reading.timestamp,
                source=reading.source,
                source_url=reading.source_url,
            ),
            advice=advice_result.advice,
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
                generated_by=advice_result.generated_by,
                fallback_reason=advice_result.fallback_reason,
            ),
        )

    return app


app = create_app()
