"""NexusAI Phase 4 FastAPI application entrypoint."""

from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app import models  # noqa: F401 — ensure ORM metadata is registered
from app.core.config import get_settings
from app.core.observability import SecurityAndTimingMiddleware, configure_observability
from app.database.base import Base
from app.database.connection import engine
from app.routers import (
    activities,
    agent,
    auth,
    conversations,
    integrations,
    jobs,
    memories,
    messages,
    system,
    tasks,
    users,
)

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Ensure tables exist for local SQLite dev; use Alembic migrations for Supabase PostgreSQL.
    if settings.database_url.startswith("sqlite"):
        Base.metadata.create_all(bind=engine)
    yield


OPENAPI_TAGS = [
    {"name": "AI Agent", "description": "Multi-agent orchestration, LangGraph chat, SSE streaming, approvals, and execution history."},
    {"name": "Background Jobs", "description": "Persistent Celery/Redis background job tracking and cancellation."},
    {"name": "Integrations", "description": "Modular external integrations catalog and Google Calendar OAuth scaffolding."},
    {"name": "System", "description": "Operational health and infrastructure readiness checks."},
    {"name": "Authentication", "description": "User registration, Argon2/JWT login, logout, and session checks."},
    {"name": "Users", "description": "Authenticated user profile read and update endpoints."},
    {"name": "Tasks", "description": "User-isolated task CRUD, status transitions, filtering, and search."},
    {"name": "Conversations", "description": "User-isolated AI chat threads with rename and cascade delete."},
    {"name": "Messages", "description": "Persistent conversation message history."},
    {"name": "Memories", "description": "User-isolated memory bank CRUD with category, expiration, and search filtering."},
    {"name": "Activities", "description": "Chronological audit trail of user actions."},
    {"name": "Health", "description": "Service, database, and AI configuration readiness checks."},
]

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "Production-hardened FastAPI backend for NexusAI — Personal AI Agent Platform (Phase 4). "
        "Includes multi-agent orchestration, real-time SSE streaming, background jobs, "
        "human approval enforcement with expiration, structured logging, observability, "
        "and external integration scaffolding."
    ),
    openapi_tags=OPENAPI_TAGS,
    debug=settings.debug,
    lifespan=lifespan,
)

configure_observability(app)
app.add_middleware(SecurityAndTimingMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


def _health_response() -> dict[str, Any]:
    db_status = "ok"
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:
        db_status = "unavailable"
    return {
        "status": "ok" if db_status == "ok" else "degraded",
        "app": settings.app_name,
        "version": settings.app_version,
        "environment": settings.environment,
        "database": "sqlite" if settings.database_url.startswith("sqlite") else "postgresql",
        "database_status": db_status,
        "ai_mode": "live" if settings.ai_configured else "unconfigured",
        "ai_provider": settings.effective_ai_provider if settings.ai_configured else "none",
        "ai_model": settings.effective_ai_model or None,
        "search_configured": settings.search_configured,
    }


@app.get("/health", tags=["Health"], summary="Root health check")
def health_root():
    return _health_response()


@app.get(f"{settings.api_v1_prefix}/health", tags=["Health"], summary="API v1 health check")
def health_v1():
    return _health_response()


# Mount all v1 routers
api_prefix = settings.api_v1_prefix
app.include_router(agent.router, prefix=api_prefix)
app.include_router(jobs.router, prefix=api_prefix)
app.include_router(integrations.router, prefix=api_prefix)
app.include_router(system.router, prefix=api_prefix)
app.include_router(auth.router, prefix=api_prefix)
app.include_router(users.router, prefix=api_prefix)
app.include_router(tasks.router, prefix=api_prefix)
app.include_router(conversations.router, prefix=api_prefix)
app.include_router(messages.router, prefix=api_prefix)
app.include_router(memories.router, prefix=api_prefix)
app.include_router(activities.router, prefix=api_prefix)
