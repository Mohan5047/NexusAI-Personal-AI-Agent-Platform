"""Task CRUD and status update schemas."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

TaskPriority = Literal["low", "medium", "high"]
TaskStatus = Literal["pending", "in_progress", "completed"]


class TaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=240)
    description: str = Field(default="", max_length=4000)
    priority: TaskPriority = "medium"
    status: TaskStatus = "pending"
    due_date: str | None = Field(default=None, max_length=32)
    tags: list[str] = Field(default_factory=list)


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=240)
    description: str | None = Field(default=None, max_length=4000)
    priority: TaskPriority | None = None
    status: TaskStatus | None = None
    due_date: str | None = Field(default=None, max_length=32)
    tags: list[str] | None = None


class TaskStatusUpdate(BaseModel):
    status: TaskStatus


class TaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    title: str
    description: str
    priority: TaskPriority
    status: TaskStatus
    due_date: str | None = None
    tags: list[str] = Field(default_factory=list)
    created_at: str
    updated_at: str
