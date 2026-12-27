"""Agent tool assembly and server-side executor for approved high-impact actions."""

from langchain_core.tools import StructuredTool
from sqlalchemy.orm import Session

from app.agent.tools.context import ToolRuntimeContext
from app.agent.tools.memory_tools import build_memory_tools
from app.agent.tools.planning_tools import build_planning_tools
from app.agent.tools.profile_tools import build_profile_tools
from app.agent.tools.research_tools import build_research_tools
from app.agent.tools.task_tools import build_task_tools
from app.database.base import utc_now
from app.models.approval import PendingApproval
from app.models.user import User
from app.services.activity_service import log_user_activity
from app.services.memory_service import delete_user_memory
from app.services.task_service import delete_user_task


def build_agent_tools(ctx: ToolRuntimeContext) -> list[StructuredTool]:
    """Assemble only the tools permitted for the active agent definition."""
    return [
        *build_task_tools(ctx),
        *build_memory_tools(ctx),
        *build_profile_tools(ctx),
        *build_planning_tools(ctx),
        *build_research_tools(ctx),
    ]


def execute_approved_action(
    db: Session,
    *,
    user: User,
    approval: PendingApproval,
) -> str:
    """Execute a high-impact action ONLY after explicit user approval is verified server-side."""
    if approval.user_id != user.id:
        raise PermissionError("Approval record does not belong to the authenticated user.")

    if approval.action_name == "delete_task" and approval.target_id:
        delete_user_task(db, user_id=user.id, task_id=approval.target_id)
        summary = f"Deleted {approval.target_resource}."
        log_user_activity(
            db,
            user_id=user.id,
            activity_type="task_deleted",
            description=summary,
            metadata={"title": summary, "task_id": approval.target_id, "route": "/tasks"},
        )
        db.commit()
        return summary

    if approval.action_name == "delete_memory" and approval.target_id:
        delete_user_memory(db, user_id=user.id, memory_id=approval.target_id)
        summary = f"Deleted {approval.target_resource}."
        log_user_activity(
            db,
            user_id=user.id,
            activity_type="memory_deleted",
            description=summary,
            metadata={"title": summary, "memory_id": approval.target_id, "route": "/memory"},
        )
        db.commit()
        return summary

    if approval.action_name == "update_user_preferences":
        changes = dict((approval.details or {}).get("changes") or {})
        merged = dict(user.preferences or {})
        merged.update(changes)
        user.preferences = merged
        user.updated_at = utc_now()
        db.commit()
        return f"Updated user preferences: {', '.join(changes.keys())}."

    raise ValueError(f"Unsupported approval action: {approval.action_name}")
