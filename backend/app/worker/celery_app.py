"""Celery configuration backed by Redis for asynchronous agent & research jobs."""

from app.core.config import get_settings

settings = get_settings()

try:
    from celery import Celery  # type: ignore[import-not-found]

    celery_app = Celery(
        "nexusai_worker",
        broker=settings.effective_celery_broker or "redis://localhost:6379/0",
        backend=settings.effective_celery_backend or "redis://localhost:6379/1",
        include=["app.worker.tasks"],
    )
    celery_app.conf.update(
        task_serializer="json",
        result_serializer="json",
        accept_content=["json"],
        timezone="UTC",
        enable_utc=True,
        task_track_started=True,
        task_time_limit=300,
        task_soft_time_limit=240,
        worker_prefetch_multiplier=1,
        broker_connection_retry_on_startup=True,
    )
except ImportError:
    celery_app = None
