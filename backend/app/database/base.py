"""SQLAlchemy 2.0 Declarative Base shared by all ORM models and Alembic."""

from datetime import datetime, timezone

from sqlalchemy.orm import DeclarativeBase


def utc_now() -> datetime:
    """Return a timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


def iso_utc(dt: datetime | None) -> str:
    """Serialize a datetime to ISO-8601 UTC string."""
    if dt is None:
        return utc_now().isoformat()
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


class Base(DeclarativeBase):
    """Declarative base class for SQLAlchemy ORM models."""
