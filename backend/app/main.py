"""NexusAI Phase 2 FastAPI application entrypoint."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.db.seed import seed_database
from app.db.session import SessionLocal, init_db
from app.routers import activities, agents, conversations, memories, research, settings, tasks
from app.schemas import HealthResponse

app_settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    if app_settings.seed_demo_data:
        db = SessionLocal()
        try:
            seed_database(db)
        finally:
            db.close()
    yield


app = FastAPI(
    title=app_settings.app_name,
    version=app_settings.app_version,
    description=(
        "REST API backend for NexusAI — Personal AI Agent Platform. "
        "Provides persistent storage for tasks, conversations, demo agents, "
        "research reports, memories, activity logs, and settings."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=app_settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _health_payload() -> HealthResponse:
    db_type = "sqlite" if app_settings.database_url.startswith("sqlite") else "postgresql"
    llm_mode = "live" if app_settings.llm_api_key else "simulated"
    return HealthResponse(
        status="ok",
        appName=app_settings.app_name,
        version=app_settings.app_version,
        database=db_type,
        llmMode=llm_mode,
    )


@app.get("/health", response_model=HealthResponse, tags=["Health"])
def health_root() -> HealthResponse:
    return _health_payload()


@app.get(f"{app_settings.api_v1_prefix}/health", response_model=HealthResponse, tags=["Health"])
def health_v1() -> HealthResponse:
    return _health_payload()


# Mount v1 domain routers
app.include_router(agents.router, prefix=app_settings.api_v1_prefix)
app.include_router(tasks.router, prefix=app_settings.api_v1_prefix)
app.include_router(conversations.router, prefix=app_settings.api_v1_prefix)
app.include_router(research.router, prefix=app_settings.api_v1_prefix)
app.include_router(memories.router, prefix=app_settings.api_v1_prefix)
app.include_router(activities.router, prefix=app_settings.api_v1_prefix)
app.include_router(settings.router, prefix=app_settings.api_v1_prefix)
