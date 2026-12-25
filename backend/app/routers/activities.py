"""Protected Activity history endpoints ordered by most recent first."""

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.activity import Activity
from app.models.user import User
from app.routers.serializers import serialize_activity
from app.schemas.activity import ActivityOut

router = APIRouter(prefix="/activities", tags=["Activities"])


@router.get("", response_model=list[ActivityOut], summary="List user activity history")
def list_activities(
    activity_type: str | None = Query(default=None),
    days: int | None = Query(default=None, ge=1, le=365),
    limit: int = Query(default=100, ge=1, le=500),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ActivityOut]:
    """Return activity events owned by the authenticated user, newest first."""
    query = db.query(Activity).filter(Activity.user_id == current_user.id)
    if activity_type:
        query = query.filter(Activity.activity_type == activity_type)
    if days is not None:
        cutoff = datetime.now(timezone.utc) - timedelta(days=days)
        query = query.filter(Activity.created_at >= cutoff)
    rows = query.order_by(Activity.created_at.desc()).limit(limit).all()
    return [serialize_activity(row) for row in rows]
