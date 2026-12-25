"""ORM model registry — import all models here so Alembic detects them."""

from app.models.activity import Activity
from app.models.conversation import Conversation
from app.models.memory import Memory
from app.models.message import Message
from app.models.task import Task
from app.models.user import User, default_user_preferences

__all__ = [
    "Activity",
    "Conversation",
    "Memory",
    "Message",
    "Task",
    "User",
    "default_user_preferences",
]
