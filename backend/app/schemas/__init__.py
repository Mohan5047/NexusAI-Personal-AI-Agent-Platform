"""Shared Pydantic v2 schemas package."""

from app.schemas.activity import ActivityOut
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse
from app.schemas.conversation import (
    ConversationCreate,
    ConversationOut,
    ConversationUpdate,
)
from app.schemas.memory import MemoryCreate, MemoryOut, MemoryUpdate
from app.schemas.message import MessageCreate, MessageOut, MessageSendResponse
from app.schemas.task import TaskCreate, TaskOut, TaskStatusUpdate, TaskUpdate
from app.schemas.user import UserOut, UserUpdate

__all__ = [
    "ActivityOut",
    "ConversationCreate",
    "ConversationOut",
    "ConversationUpdate",
    "LoginRequest",
    "MemoryCreate",
    "MemoryOut",
    "MemoryUpdate",
    "MessageCreate",
    "MessageOut",
    "MessageSendResponse",
    "RegisterRequest",
    "TaskCreate",
    "TaskOut",
    "TaskStatusUpdate",
    "TaskUpdate",
    "TokenResponse",
    "UserOut",
    "UserUpdate",
]
