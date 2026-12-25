"""User-scoped activity logging helper service."""

from sqlalchemy.orm import Session

from app.database.base import utc_now
from app.models.activity import Activity
from app.utils.id import generate_id


def log_user_activity(
    db: Session,
    *,
    user_id: str,
    activity_type: str,
    description: str,
    metadata: dict | None = None,
) -> Activity:
    """Persist an activity event scoped to the given user."""
    event = Activity(
        id=generate_id("act"),
        user_id=user_id,
        activity_type=activity_type,
        description=description,
        metadata_json=metadata,
        created_at=utc_now(),
    )
    db.add(event)
    return event
