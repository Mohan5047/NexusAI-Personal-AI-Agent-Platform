"""ORM model registry — import all models here so Alembic detects them."""

from app.models.activity import Activity
from app.models.agent_execution import AgentExecution
from app.models.approval import PendingApproval
from app.models.background_job import BackgroundJob
from app.models.conversation import Conversation
from app.models.integration import IntegrationConnection
from app.models.memory import Memory
from app.models.message import Message
from app.models.research_report import ResearchReport
from app.models.task import Task
from app.models.user import User, default_user_preferences

__all__ = [
    "Activity",
    "AgentExecution",
    "BackgroundJob",
    "Conversation",
    "IntegrationConnection",
    "Memory",
    "Message",
    "PendingApproval",
    "ResearchReport",
    "Task",
    "User",
    "default_user_preferences",
]
