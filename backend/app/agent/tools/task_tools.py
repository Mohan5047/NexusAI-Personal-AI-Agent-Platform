"""LangChain-compatible task management tools with Pydantic validation and user isolation."""

import logging
from typing import Literal

from langchain_core.tools import StructuredTool
from pydantic import BaseModel, Field

from app.agent.tools.context import ToolRuntimeContext
from app.schemas.task import TaskCreate, TaskUpdate
from app.services.task_service import (
    create_user_task,
    get_user_task,
    list_user_tasks,
    update_task_status,
    update_user_task,
)

logger = logging.getLogger(__name__)


class CreateTaskInput(BaseModel):
    title: str = Field(..., min_length=1, max_length=240, description="Concise task title.")
    description: str = Field(default="", max_length=2000, description="Optional task details.")
    priority: Literal["low", "medium", "high"] = Field(
        default="medium", description="Task priority level."
    )
    due_date: str | None = Field(
        default=None, description="Optional ISO due date in YYYY-MM-DD format."
    )
    tags: list[str] = Field(default_factory=list, description="Optional short lowercase tags.")


class GetTasksInput(BaseModel):
    status: Literal["pending", "in_progress", "completed"] | None = Field(
        default=None, description="Filter by task status."
    )
    priority: Literal["low", "medium", "high"] | None = Field(
        default=None, description="Filter by task priority."
    )
    search: str | None = Field(default=None, description="Keyword search across title/description.")


class TaskIdInput(BaseModel):
    task_id: str = Field(..., min_length=1, description="Exact ID of the user's task.")


class UpdateTaskInput(BaseModel):
    task_id: str = Field(..., min_length=1, description="Exact ID of the user's task.")
    title: str | None = Field(default=None, min_length=1, max_length=240)
    description: str | None = Field(default=None, max_length=2000)
    priority: Literal["low", "medium", "high"] | None = None
    status: Literal["pending", "in_progress", "completed"] | None = None
    due_date: str | None = None
    tags: list[str] | None = None


class DeleteTaskInput(BaseModel):
    task_id: str = Field(..., min_length=1, description="Exact ID of the task to delete.")
    reason: str = Field(
        default="User requested task deletion.",
        description="Short explanation shown in the approval confirmation dialog.",
    )


def _serialize_task(task) -> dict:
    return {
        "id": task.id,
        "title": task.title,
        "description": task.description,
        "priority": task.priority,
        "status": task.status,
        "due_date": task.due_date,
        "tags": list(task.tags or []),
    }


def build_task_tools(ctx: ToolRuntimeContext) -> list[StructuredTool]:
    def create_task(
        title: str,
        description: str = "",
        priority: Literal["low", "medium", "high"] = "medium",
        due_date: str | None = None,
        tags: list[str] | None = None,
    ) -> dict:
        if err := ctx.ensure_allowed("create_task"):
            return {"status": "error", "error": err}
        try:
            task = create_user_task(
                ctx.db,
                user_id=ctx.user.id,
                payload=TaskCreate(
                    title=title,
                    description=description,
                    priority=priority,
                    status="pending",
                    due_date=due_date,
                    tags=tags or [],
                ),
            )
            logger.info("agent.create_task user=%s task=%s", ctx.user.id, task.id)
            ctx.record_action("task_created", f"Created task: {task.title}", task.id)
            return {"status": "ok", "task": _serialize_task(task)}
        except Exception as exc:
            logger.warning("agent.create_task failed: %s", exc)
            return {"status": "error", "error": str(exc)}

    def get_tasks(
        status: Literal["pending", "in_progress", "completed"] | None = None,
        priority: Literal["low", "medium", "high"] | None = None,
        search: str | None = None,
    ) -> dict:
        if err := ctx.ensure_allowed("get_tasks"):
            return {"status": "error", "error": err}
        try:
            tasks = list_user_tasks(
                ctx.db,
                user_id=ctx.user.id,
                status_filter=status,
                priority=priority,
                search=search,
            )
            return {
                "status": "ok",
                "count": len(tasks),
                "tasks": [_serialize_task(t) for t in tasks[:25]],
            }
        except Exception as exc:
            return {"status": "error", "error": str(exc)}

    def get_task(task_id: str) -> dict:
        if err := ctx.ensure_allowed("get_task"):
            return {"status": "error", "error": err}
        try:
            task = get_user_task(ctx.db, user_id=ctx.user.id, task_id=task_id)
            return {"status": "ok", "task": _serialize_task(task)}
        except Exception as exc:
            return {"status": "error", "error": getattr(exc, "detail", str(exc))}

    def update_task(
        task_id: str,
        title: str | None = None,
        description: str | None = None,
        priority: Literal["low", "medium", "high"] | None = None,
        status: Literal["pending", "in_progress", "completed"] | None = None,
        due_date: str | None = None,
        tags: list[str] | None = None,
    ) -> dict:
        if err := ctx.ensure_allowed("update_task"):
            return {"status": "error", "error": err}
        try:
            fields: dict = {}
            if title is not None:
                fields["title"] = title
            if description is not None:
                fields["description"] = description
            if priority is not None:
                fields["priority"] = priority
            if status is not None:
                fields["status"] = status
            if due_date is not None:
                fields["due_date"] = due_date
            if tags is not None:
                fields["tags"] = tags
            task = update_user_task(
                ctx.db,
                user_id=ctx.user.id,
                task_id=task_id,
                payload=TaskUpdate(**fields),
            )
            ctx.record_action("task_updated", f"Updated task: {task.title}", task.id)
            return {"status": "ok", "task": _serialize_task(task)}
        except Exception as exc:
            return {"status": "error", "error": getattr(exc, "detail", str(exc))}

    def complete_task(task_id: str) -> dict:
        if err := ctx.ensure_allowed("complete_task"):
            return {"status": "error", "error": err}
        try:
            task = update_task_status(
                ctx.db, user_id=ctx.user.id, task_id=task_id, new_status="completed"
            )
            ctx.record_action("task_completed", f"Completed task: {task.title}", task.id)
            return {"status": "ok", "task": _serialize_task(task)}
        except Exception as exc:
            return {"status": "error", "error": getattr(exc, "detail", str(exc))}

    def delete_task(task_id: str, reason: str = "User requested task deletion.") -> dict:
        """HIGH IMPACT: Never deletes immediately — always queues backend human approval."""
        if err := ctx.ensure_allowed("delete_task"):
            return {"status": "error", "error": err}
        try:
            task = get_user_task(ctx.db, user_id=ctx.user.id, task_id=task_id)
        except Exception as exc:
            return {"status": "error", "error": getattr(exc, "detail", str(exc))}

        approval = ctx.queue_approval(
            action_name="delete_task",
            target_resource=f"Task: {task.title}",
            target_id=task.id,
            details={
                "task_id": task.id,
                "title": task.title,
                "priority": task.priority,
                "status": task.status,
                "due_date": task.due_date,
            },
            reason=reason,
        )
        return {
            "status": "awaiting_approval",
            "message": (
                f"Deletion of task '{task.title}' requires your explicit confirmation before "
                "it can be executed."
            ),
            "approval": approval,
        }

    tools = [
        StructuredTool.from_function(
            func=create_task,
            name="create_task",
            description="Create a new task for the authenticated user. Extract title, priority, and due_date (YYYY-MM-DD).",
            args_schema=CreateTaskInput,
        ),
        StructuredTool.from_function(
            func=get_tasks,
            name="get_tasks",
            description="List the authenticated user's tasks, optionally filtered by status, priority, or keyword search.",
            args_schema=GetTasksInput,
        ),
        StructuredTool.from_function(
            func=get_task,
            name="get_task",
            description="Fetch details for a single task by its exact task_id.",
            args_schema=TaskIdInput,
        ),
        StructuredTool.from_function(
            func=update_task,
            name="update_task",
            description="Update fields on an existing user task by task_id.",
            args_schema=UpdateTaskInput,
        ),
        StructuredTool.from_function(
            func=complete_task,
            name="complete_task",
            description="Mark a specific task as completed by task_id. Confirm if multiple tasks match.",
            args_schema=TaskIdInput,
        ),
        StructuredTool.from_function(
            func=delete_task,
            name="delete_task",
            description="Request deletion of a task by task_id. Always requires human approval before execution.",
            args_schema=DeleteTaskInput,
        ),
    ]
    return [t for t in tools if t.name in ctx.allowed_tools]
