"""Protected Task CRUD endpoints with filtering, search, and status updates."""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.routers.serializers import serialize_task
from app.schemas.task import (
    TaskCreate,
    TaskOut,
    TaskPriority,
    TaskStatus,
    TaskStatusUpdate,
    TaskUpdate,
)
from app.services.task_service import (
    create_user_task,
    delete_user_task,
    get_user_task,
    list_user_tasks,
    update_task_status,
    update_user_task,
)

router = APIRouter(prefix="/tasks", tags=["Tasks"])


@router.get("", response_model=list[TaskOut], summary="List authenticated user's tasks")
def list_tasks(
    status_filter: TaskStatus | None = Query(default=None, alias="status"),
    priority: TaskPriority | None = Query(default=None),
    search: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[TaskOut]:
    """List tasks belonging to the authenticated user, sorted by newest first."""
    tasks = list_user_tasks(
        db,
        user_id=current_user.id,
        status_filter=status_filter,
        priority=priority,
        search=search,
    )
    return [serialize_task(task) for task in tasks]


@router.post(
    "",
    response_model=TaskOut,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new task",
)
def create_task(
    payload: TaskCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TaskOut:
    """Create a task owned by the authenticated user and log an activity event."""
    return serialize_task(create_user_task(db, user_id=current_user.id, payload=payload))


@router.get("/{task_id}", response_model=TaskOut, summary="Get a single task by ID")
def get_task(
    task_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TaskOut:
    """Fetch a single task owned by the authenticated user."""
    return serialize_task(get_user_task(db, user_id=current_user.id, task_id=task_id))


@router.put("/{task_id}", response_model=TaskOut, summary="Update a task")
def update_task(
    task_id: str,
    payload: TaskUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TaskOut:
    """Update fields on an authenticated user's task."""
    return serialize_task(
        update_user_task(db, user_id=current_user.id, task_id=task_id, payload=payload)
    )


@router.patch(
    "/{task_id}/status",
    response_model=TaskOut,
    summary="Update task status",
)
def patch_task_status(
    task_id: str,
    payload: TaskStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TaskOut:
    """Transition a task's status (pending, in_progress, completed)."""
    return serialize_task(
        update_task_status(
            db, user_id=current_user.id, task_id=task_id, new_status=payload.status
        )
    )


@router.delete(
    "/{task_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a task",
)
def delete_task(
    task_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Delete an authenticated user's task permanently."""
    delete_user_task(db, user_id=current_user.id, task_id=task_id)
