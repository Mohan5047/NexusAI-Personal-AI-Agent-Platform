"""Celery background tasks with persistent PostgreSQL job state updates."""

from app.database.base import utc_now
from app.database.connection import SessionLocal
from app.models.background_job import BackgroundJob
from app.worker.celery_app import celery_app


def _execute_research_job(job_id: str) -> dict:
    """Core research workflow runner (persists progress cleanly across worker restarts)."""
    from app.agent.search_provider import get_search_provider

    with SessionLocal() as db:
        job = db.get(BackgroundJob, job_id)
        if not job or job.status == "cancelled":
            return {"status": "cancelled"}

        job.status = "running"
        job.progress = 20
        job.started_at = utc_now()
        db.commit()

        try:
            topic = str((job.payload or {}).get("topic") or "").strip()
            provider = get_search_provider()
            search_res = provider.search(query=topic, max_results=5)
            job.progress = 75
            db.commit()

            job.status = "completed"
            job.progress = 100
            job.completed_at = utc_now()
            job.result = {
                "topic": topic,
                "search_available": search_res.available,
                "provider": search_res.provider,
                "message": search_res.message,
                "sources": [
                    {
                        "title": h.title,
                        "url": h.url,
                        "snippet": h.snippet,
                        "source": h.source,
                    }
                    for h in search_res.results
                ],
                "generated_at": utc_now().isoformat(),
            }
            db.commit()
            return job.result
        except Exception as exc:
            job.status = "failed"
            job.error_details = f"{exc.__class__.__name__}: {exc}"
            job.completed_at = utc_now()
            db.commit()
            raise


if celery_app is not None:

    @celery_app.task(name="nexusai.run_research_job", bind=True, max_retries=2)
    def run_research_job_task(self, job_id: str) -> dict:
        try:
            return _execute_research_job(job_id)
        except Exception as exc:
            raise self.retry(exc=exc, countdown=10)
else:
    run_research_job_task = None
