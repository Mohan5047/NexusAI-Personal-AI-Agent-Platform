"""System observability & infrastructure readiness endpoint."""

import logging

from fastapi import APIRouter
from sqlalchemy import text

from app.core.config import get_settings
from app.database.connection import engine

router = APIRouter(prefix="/system", tags=["System"])
logger = logging.getLogger(__name__)


def _check_redis(redis_url: str) -> str:
    if not redis_url:
        return "unconfigured"
    try:
        import redis  # type: ignore[import-not-found]

        client = redis.from_url(redis_url, socket_connect_timeout=1.5, socket_timeout=1.5)
        client.ping()
        return "ok"
    except ImportError:
        return "driver_missing"
    except Exception as exc:
        logger.warning("Redis health check failed: %s", exc.__class__.__name__)
        return "unavailable"


@router.get("/status", summary="Check backend, database, Redis, AI, and worker readiness")
def system_status() -> dict:
    """Return safe operational status without leaking internal URLs, keys, or secrets."""
    settings = get_settings()

    db_status = "ok"
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:
        db_status = "unavailable"

    redis_status = _check_redis(settings.redis_url.strip())
    worker_status = "configured" if (settings.effective_celery_broker and redis_status == "ok") else "inactive"

    return {
        "status": "ok" if db_status == "ok" else "degraded",
        "version": settings.app_version,
        "environment": settings.environment,
        "services": {
            "backend": "ok",
            "database": db_status,
            "database_engine": "sqlite" if settings.database_url.startswith("sqlite") else "postgresql",
            "redis": redis_status,
            "worker": worker_status,
            "ai_provider": "configured" if settings.ai_configured else "unconfigured",
            "ai_model": settings.effective_ai_model or None,
            "search_provider": "configured" if settings.search_configured else "unconfigured",
            "google_calendar": "configured" if settings.google_calendar_configured else "unconfigured",
            "sentry": "enabled" if settings.sentry_dsn.strip() else "disabled",
        },
    }
