"""Activity timeline endpoints with type and date-window filters."""

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models import ActivityEventModel
from app.routers.serializers import serialize_activity
from app.schemas import ActivityCreate, ActivityOut, ActivityType
from app.services.activity import record_activity

router = APIRouter(prefix="/activities", tags=["Activity"])


@router.get("", response_model=list[ActivityOut])
def list_activities(
    activity_type: ActivityType | None = Query(default=None, alias="type"),
    days: int | None = Query(default=None, ge=1, le=365),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
) -> list[ActivityOut]:
    query = db.query(ActivityEventModel)
    if activity_type:
        query = query.filter(ActivityEventModel.type == activity_type)
    if days is not None:
        cutoff = datetime.now(timezone.utc) - timedelta(days=days)
        query = query.filter(ActivityEventModel.timestamp >= cutoff)
    rows = query.order_by(ActivityEventModel.timestamp.desc()).limit(limit).all()
    return [serialize_activity(row) for row in rows]


@router.post("", response_model=ActivityOut, status_code=status.HTTP_201_CREATED)
def create_activity(payload: ActivityCreate, db: Session = Depends(get_db)) -> ActivityOut:
    event = record_activity(
        db,
        event_type=payload.type,
        title=payload.title.strip(),
        description=payload.description.strip(),
        route=payload.route,
        metadata=payload.metadata,
    )
    db.commit()
    db.refresh(event)
    return serialize_activity(event)
