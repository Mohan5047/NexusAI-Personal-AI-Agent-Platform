"""Shared ID generation and activity event helpers."""

import secrets
import time

from sqlalchemy.orm import Session

from app.models import ActivityEventModel, utc_now


def generate_id(prefix: str) -> str:
    ts = hex(int(time.time() * 1000))[2:]
    rand = secrets.token_hex(3)
    return f"{prefix}_{ts}_{rand}"


def record_activity(
    db: Session,
    event_type: str,
    title: str,
    description: str,
    route: str | None = None,
    metadata: dict[str, str] | None = None,
) -> ActivityEventModel:
    event = ActivityEventModel(
        id=generate_id("act"),
        type=event_type,
        title=title,
        description=description,
        route=route,
        metadata_json=metadata,
        timestamp=utc_now(),
    )
    db.add(event)
    return event
