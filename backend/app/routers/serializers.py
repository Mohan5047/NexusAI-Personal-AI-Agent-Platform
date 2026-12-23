"""Helpers to serialize SQLAlchemy ORM models into API response schemas."""

from app.models import (
    ActivityEventModel,
    ConversationModel,
    MemoryItemModel,
    MessageModel,
    ResearchReportModel,
    SettingsModel,
    TaskModel,
    iso_utc,
)
from app.schemas import (
    ActivityOut,
    AppSettingsSchema,
    ChatMessageOut,
    ConversationOut,
    MemoryOut,
    ResearchReportOut,
    TaskOut,
)


def serialize_task(task: TaskModel) -> TaskOut:
    return TaskOut(
        id=task.id,
        title=task.title,
        description=task.description,
        priority=task.priority,  # type: ignore[arg-type]
        status=task.status,  # type: ignore[arg-type]
        dueDate=task.due_date,
        tags=list(task.tags or []),
        createdAt=iso_utc(task.created_at),
        updatedAt=iso_utc(task.updated_at),
    )


def serialize_message(msg: MessageModel) -> ChatMessageOut:
    return ChatMessageOut(
        id=msg.id,
        role=msg.role,  # type: ignore[arg-type]
        content=msg.content,
        timestamp=iso_utc(msg.timestamp),
        agentId=msg.agent_id,
    )


def serialize_conversation(conv: ConversationModel) -> ConversationOut:
    return ConversationOut(
        id=conv.id,
        title=conv.title,
        agentId=conv.agent_id,
        messages=[serialize_message(m) for m in conv.messages],
        createdAt=iso_utc(conv.created_at),
        updatedAt=iso_utc(conv.updated_at),
    )


def serialize_research(report: ResearchReportModel) -> ResearchReportOut:
    return ResearchReportOut(
        id=report.id,
        topic=report.topic,
        summary=report.summary,
        keyFindings=list(report.key_findings or []),
        recommendations=list(report.recommendations or []),
        sources=list(report.sources or []),
        createdAt=iso_utc(report.created_at),
        saved=report.saved,
        isSimulated=report.is_simulated,
    )


def serialize_memory(memory: MemoryItemModel) -> MemoryOut:
    return MemoryOut(
        id=memory.id,
        title=memory.title,
        content=memory.content,
        category=memory.category,  # type: ignore[arg-type]
        tags=list(memory.tags or []),
        createdAt=iso_utc(memory.created_at),
        updatedAt=iso_utc(memory.updated_at),
    )


def serialize_activity(event: ActivityEventModel) -> ActivityOut:
    return ActivityOut(
        id=event.id,
        type=event.type,  # type: ignore[arg-type]
        title=event.title,
        description=event.description,
        timestamp=iso_utc(event.timestamp),
        route=event.route,
        metadata=event.metadata_json,
    )


def serialize_settings(row: SettingsModel) -> AppSettingsSchema:
    return AppSettingsSchema(
        profile=row.profile,
        theme=row.theme,  # type: ignore[arg-type]
        notifications=row.notifications,
        aiPreferences=row.ai_preferences,
    )
