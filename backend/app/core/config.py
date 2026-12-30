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
    app_version: str = "0.4.0"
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

    # Rate limiting for authentication & agent endpoints
    auth_rate_limit_requests: int = 10
    auth_rate_limit_window_seconds: int = 60
    agent_rate_limit_requests: int = 30
    agent_rate_limit_window_seconds: int = 60

    # Centralized AI / LLM provider configuration (server-side ONLY — never expose to frontend)
    ai_provider: str = "openai"
    ai_model: str = ""
    ai_api_key: str = ""
    ai_base_url: str = ""
    ai_temperature: float = 0.2
    ai_timeout_seconds: float = 45.0
    ai_max_retries: int = 2
    ai_max_tool_calls: int = 6
    ai_max_graph_iterations: int = 8
    ai_max_delegation_depth: int = 2
    ai_memory_token_budget: int = 800
    approval_expire_minutes: int = 60

    # Redis & Celery background job queue (optional in single-process local dev)
    redis_url: str = ""
    celery_broker_url: str = ""
    celery_result_backend: str = ""

    # Observability (Sentry DSN — optional)
    sentry_dsn: str = ""

    # External OAuth integrations (server-side ONLY — never expose client secrets to frontend)
    google_client_id: str = ""
    google_client_secret: str = ""
    google_redirect_uri: str = "http://localhost:8000/api/v1/integrations/google-calendar/callback"

    # Optional external web search provider for Research Agent (e.g. "tavily")
    search_provider: str = ""
    search_api_key: str = ""
    search_timeout_seconds: float = 15.0

    # Legacy alias fallback kept non-breaking for existing .env files
    llm_provider: str = ""
    llm_api_key: str = ""
    llm_model: str = ""

    @property
    def effective_ai_provider(self) -> str:
        return (self.ai_provider or self.llm_provider or "openai").strip().lower()

    @property
    def effective_ai_api_key(self) -> str:
        return (self.ai_api_key or self.llm_api_key or "").strip()

    @property
    def effective_ai_model(self) -> str:
        return (self.ai_model or self.llm_model or "").strip()

    @property
    def ai_configured(self) -> bool:
        return bool(self.effective_ai_api_key and self.effective_ai_model)

    @property
    def search_configured(self) -> bool:
        return bool(self.search_provider.strip() and self.search_api_key.strip())

    @property
    def redis_configured(self) -> bool:
        return bool(self.redis_url.strip())

    @property
    def effective_celery_broker(self) -> str:
        return (self.celery_broker_url or self.redis_url).strip()

    @property
    def effective_celery_backend(self) -> str:
        return (self.celery_result_backend or self.redis_url).strip()

    @property
    def google_calendar_configured(self) -> bool:
        return bool(self.google_client_id.strip() and self.google_client_secret.strip())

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
