"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "NexusAI API"
    app_version: str = "0.2.0"
    environment: str = "development"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"

    # Database (Supabase PostgreSQL in production; SQLite fallback for local offline dev/tests)
    database_url: str = "sqlite:///./nexusai.db"

    # Security / JWT (MUST be overridden via backend/.env in production)
    jwt_secret_key: str = "dev-only-insecure-secret-key-change-in-production-min-32-chars"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30

    # CORS
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173"

    # Rate limiting for authentication endpoints
    auth_rate_limit_requests: int = 10
    auth_rate_limit_window_seconds: int = 60

    # Server-side AI config (simulated in Phase 2; LLM execution belongs to Phase 3)
    llm_provider: str = "mock"
    llm_api_key: str = ""
    llm_model: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"

    @field_validator("database_url")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        url = value.strip() or "sqlite:///./nexusai.db"
        # Normalize Heroku/Supabase style postgres:// URLs to SQLAlchemy psycopg v3 dialect
        if url.startswith("postgres://"):
            return "postgresql+psycopg://" + url[len("postgres://") :]
        if url.startswith("postgresql://") and "+psycopg" not in url and "+asyncpg" not in url:
            return "postgresql+psycopg://" + url[len("postgresql://") :]
        return url

    @field_validator("debug")
    @classmethod
    def disable_debug_in_prod(cls, value: bool, info) -> bool:
        env = str(info.data.get("environment", "development")).lower()
        return False if env == "production" else value


@lru_cache
def get_settings() -> Settings:
    return Settings()
