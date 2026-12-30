"""Protected background job endpoints (persistent PostgreSQL job tracking)."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.base import iso_utc, utc_now
from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.background_job import BackgroundJob
from app.models.user import User
from app.utils.id import generate_id

router = APIRouter(prefix="/jobs", tags=["Background Jobs"])


class CreateResearchJobRequest(BaseModel):
    topic: str = Field(..., min_length=2, max_length=300)


def _serialize_job(job: BackgroundJob) -> dict:
    return {
        "id": job.id,
        "job_type": job.job_type,
        "title": job.title,
        "status": job.status,
        "progress": job.progress,
        "result": job.result,
        "error_details": job.error_details,
        "created_at": iso_utc(job.created_at),
        "started_at": iso_utc(job.started_at) if job.started_at else None,
        "completed_at": iso_utc(job.completed_at) if job.completed_at else None,
    }


@router.get("", summary="List user's background jobs")
def list_jobs(
    limit: int = Query(default=30, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    rows = (
        db.query(BackgroundJob)
        .filter(BackgroundJob.user_id == current_user.id)
        .order_by(BackgroundJob.created_at.desc())
        .limit(limit)
        .all()
    )
    return [_serialize_job(r) for r in rows]


@router.get("/{job_id}", summary="Get background job status & result")
def get_job(
    job_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    job = (
        db.query(BackgroundJob)
        .filter(BackgroundJob.id == job_id, BackgroundJob.user_id == current_user.id)
        .first()
    )
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found.")
    return _serialize_job(job)


@router.post(
    "/research",
    status_code=status.HTTP_202_ACCEPTED,
    summary="Queue a background research job",
)
def queue_research_job(
    payload: CreateResearchJobRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Persist a research job in PostgreSQL and dispatch to Celery when Redis is configured."""
    settings = get_settings()
    job = BackgroundJob(
        id=generate_id("job"),
        user_id=current_user.id,
        job_type="research",
        title=f"Research: {payload.topic.strip()}",
        payload={"topic": payload.topic.strip()},
        status="pending",
        progress=0,
        created_at=utc_now(),
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    if settings.effective_celery_broker:
        try:
            from app.worker.tasks import run_research_job_task

            if run_research_job_task is not None:
                async_res = run_research_job_task.delay(job.id)
                job.celery_task_id = async_res.id
                job.status = "queued"
                db.commit()
                db.refresh(job)
        except Exception as exc:
            job.status = "pending"
            job.error_details = f"Queue unavailable ({exc.__class__.__name__}); job persisted."
            db.commit()
            db.refresh(job)

    return _serialize_job(job)


@router.post("/{job_id}/cancel", summary="Cancel a pending or queued background job")
def cancel_job(
    job_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    job = (
        db.query(BackgroundJob)
        .filter(BackgroundJob.id == job_id, BackgroundJob.user_id == current_user.id)
        .first()
    )
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found.")
    if job.status in {"completed", "failed", "cancelled"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Job cannot be cancelled from status '{job.status}'.",
        )
    job.status = "cancelled"
    job.completed_at = utc_now()
    db.commit()
    db.refresh(job)
    return _serialize_job(job)
