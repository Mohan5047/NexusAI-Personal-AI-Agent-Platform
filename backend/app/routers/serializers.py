"""ORM-to-Pydantic serialization helpers for clean API responses."""

from app.database.base import iso_utc
from app.models.activity import Activity
from app.models.conversation import Conversation
from app.models.memory import Memory
from app.models.message import Message
from app.models.task import Task
from app.models.user import User
from app.schemas.activity import ActivityOut
from app.schemas.conversation import ConversationOut
from app.schemas.memory import MemoryOut
from app.schemas.message import MessageOut
from app.schemas.task import TaskOut
from app.schemas.user import UserOut


def serialize_user(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        username=user.username,
        email=user.email,
        full_name=user.full_name,
        profile_image=user.profile_image,
        preferences=dict(user.preferences or {}),
        created_at=iso_utc(user.created_at),
        updated_at=iso_utc(user.updated_at),
    )


def serialize_task(task: Task) -> TaskOut:
    return TaskOut(
        id=task.id,
        user_id=task.user_id,
        title=task.title,
        description=task.description,
        priority=task.priority,  # type: ignore[arg-type]
        status=task.status,  # type: ignore[arg-type]
        due_date=task.due_date,
        tags=list(task.tags or []),
        created_at=iso_utc(task.created_at),
        updated_at=iso_utc(task.updated_at),
    )


def serialize_message(message: Message) -> MessageOut:
    return MessageOut(
        id=message.id,
        conversation_id=message.conversation_id,
        user_id=message.user_id,
        role=message.role,  # type: ignore[arg-type]
        content=message.content,
        agent_id=message.agent_id,
        created_at=iso_utc(message.created_at),
    )


def serialize_conversation(conv: Conversation) -> ConversationOut:
    return ConversationOut(
        id=conv.id,
        user_id=conv.user_id,
        title=conv.title,
        agent_id=conv.agent_id,
        messages=[serialize_message(m) for m in conv.messages],
        created_at=iso_utc(conv.created_at),
        updated_at=iso_utc(conv.updated_at),
    )


def serialize_memory(memory: Memory) -> MemoryOut:
    return MemoryOut(
        id=memory.id,
        user_id=memory.user_id,
        title=memory.title,
        content=memory.content,
        category=memory.category,  # type: ignore[arg-type]
        tags=list(memory.tags or []),
        created_at=iso_utc(memory.created_at),
        updated_at=iso_utc(memory.updated_at),
    )


def serialize_activity(event: Activity) -> ActivityOut:
    return ActivityOut(
        id=event.id,
        user_id=event.user_id,
        activity_type=event.activity_type,
        description=event.description,
        metadata=event.metadata_json,
        created_at=iso_utc(event.created_at),
    )
