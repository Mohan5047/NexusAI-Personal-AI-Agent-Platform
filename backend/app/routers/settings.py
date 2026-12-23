"""Application settings, workspace state snapshot, and demo reset endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.seed import DEFAULT_SETTINGS, seed_database
from app.db.session import get_db
from app.models import (
    ActivityEventModel,
    ConversationModel,
    MemoryItemModel,
    ResearchReportModel,
    SettingsModel,
    TaskModel,
    utc_now,
)
from app.routers.serializers import (
    serialize_activity,
    serialize_conversation,
    serialize_memory,
    serialize_research,
    serialize_settings,
    serialize_task,
)
from app.schemas import AppSettingsSchema, NexusStateSnapshotOut

router = APIRouter(tags=["Settings & State"])


def _ensure_settings(db: Session) -> SettingsModel:
    row = db.get(SettingsModel, "default")
    if not row:
        row = SettingsModel(
            id="default",
            profile=DEFAULT_SETTINGS["profile"],
            theme=DEFAULT_SETTINGS["theme"],
            notifications=DEFAULT_SETTINGS["notifications"],
            ai_preferences=DEFAULT_SETTINGS["aiPreferences"],
        )
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


@router.get("/settings", response_model=AppSettingsSchema)
def get_settings_endpoint(db: Session = Depends(get_db)) -> AppSettingsSchema:
    return serialize_settings(_ensure_settings(db))


@router.put("/settings", response_model=AppSettingsSchema)
def update_settings_endpoint(
    payload: AppSettingsSchema, db: Session = Depends(get_db)
) -> AppSettingsSchema:
    row = _ensure_settings(db)
    row.profile = payload.profile.model_dump()
    row.theme = payload.theme
    row.notifications = payload.notifications.model_dump()
    row.ai_preferences = payload.aiPreferences.model_dump()
    row.updated_at = utc_now()
    db.commit()
    db.refresh(row)
    return serialize_settings(row)


def _build_snapshot(db: Session) -> NexusStateSnapshotOut:
    tasks = db.query(TaskModel).order_by(TaskModel.due_date.asc()).all()
    conversations = (
        db.query(ConversationModel).order_by(ConversationModel.updated_at.desc()).all()
    )
    reports = (
        db.query(ResearchReportModel).order_by(ResearchReportModel.created_at.desc()).all()
    )
    memories = db.query(MemoryItemModel).order_by(MemoryItemModel.updated_at.desc()).all()
    activities = (
        db.query(ActivityEventModel)
        .order_by(ActivityEventModel.timestamp.desc())
        .limit(100)
        .all()
    )
    settings_row = _ensure_settings(db)
    return NexusStateSnapshotOut(
        tasks=[serialize_task(t) for t in tasks],
        conversations=[serialize_conversation(c) for c in conversations],
        activeConversationId=conversations[0].id if conversations else None,
        researchReports=[serialize_research(r) for r in reports],
        memories=[serialize_memory(m) for m in memories],
        activities=[serialize_activity(a) for a in activities],
        settings=serialize_settings(settings_row),
    )


@router.get("/state", response_model=NexusStateSnapshotOut)
def get_workspace_state(db: Session = Depends(get_db)) -> NexusStateSnapshotOut:
    return _build_snapshot(db)


@router.post("/reset", response_model=NexusStateSnapshotOut)
def reset_demo_data(db: Session = Depends(get_db)) -> NexusStateSnapshotOut:
    seed_database(db, force=True)
    return _build_snapshot(db)
