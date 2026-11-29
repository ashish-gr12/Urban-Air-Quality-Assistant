"""Application configuration loaded from environment variables / .env."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings.

    All values can be overridden with environment variables (case-insensitive)
    or a local ``.env`` file. Never commit real secrets.
    """

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "Winter Smog & Air Quality Assistant API"
    app_version: str = "0.1.0"
    environment: str = "development"

    openaq_api_key: str | None = None
    waqi_token: str | None = None

    groq_api_key: str | None = None
    groq_model: str = "openai/gpt-oss-120b"
    openrouter_api_key: str | None = None
    openrouter_model: str = "openrouter/free"

    request_timeout_seconds: float = Field(default=8.0, gt=0, le=60)
    llm_timeout_seconds: float = Field(default=20.0, gt=0, le=120)

    # Comma-separated list, e.g. "http://localhost:5173,https://app.example.com"
    allowed_origins: str = "http://localhost:5173"

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return a cached settings instance."""

    return Settings()
