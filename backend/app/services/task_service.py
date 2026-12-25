"""Task CRUD business logic with strict per-user data isolation."""

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.database.base import utc_now
from app.models.task import Task
from app.schemas.task import TaskCreate, TaskStatus, TaskUpdate
from app.services.activity_service import log_user_activity
from app.utils.id import generate_id


def list_user_tasks(
    db: Session,
    *,
    user_id: str,
    status_filter: str | None = None,
    priority: str | None = None,
    search: str | None = None,
) -> list[Task]:
    query = db.query(Task).filter(Task.user_id == user_id)
    if status_filter:
        query = query.filter(Task.status == status_filter)
    if priority:
        query = query.filter(Task.priority == priority)
    rows = query.order_by(Task.created_at.desc()).all()

    if search and search.strip():
        needle = search.strip().lower()
        rows = [
            row
            for row in rows
            if needle in row.title.lower()
            or needle in row.description.lower()
            or any(needle in t.lower() for t in (row.tags or []))
        ]
    return rows


def get_user_task(db: Session, *, user_id: str, task_id: str) -> Task:
    task = db.query(Task).filter(Task.id == task_id, Task.user_id == user_id).first()
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    return task


def create_user_task(db: Session, *, user_id: str, payload: TaskCreate) -> Task:
    now = utc_now()
    task = Task(
        id=generate_id("task"),
        user_id=user_id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        priority=payload.priority,
        status=payload.status,
        due_date=payload.due_date,
        tags=[t.strip().lower() for t in payload.tags if t.strip()],
        created_at=now,
        updated_at=now,
    )
    db.add(task)
    log_user_activity(
        db,
        user_id=user_id,
        activity_type="task_created",
        description=f"Created task: {task.title}",
        metadata={
            "title": f"Created task: {task.title}",
            "task_id": task.id,
            "priority": task.priority,
            "route": "/tasks",
        },
    )
    db.commit()
    db.refresh(task)
    return task


def update_user_task(
    db: Session, *, user_id: str, task_id: str, payload: TaskUpdate
) -> Task:
    task = get_user_task(db, user_id=user_id, task_id=task_id)
    was_completed = task.status == "completed"

    updates = payload.model_dump(exclude_unset=True)
    if "title" in updates and updates["title"] is not None:
        task.title = updates["title"].strip()
    if "description" in updates and updates["description"] is not None:
        task.description = updates["description"].strip()
    if "priority" in updates and updates["priority"] is not None:
        task.priority = updates["priority"]
    if "status" in updates and updates["status"] is not None:
        task.status = updates["status"]
    if "due_date" in updates:
        task.due_date = updates["due_date"]
    if "tags" in updates and updates["tags"] is not None:
        task.tags = [t.strip().lower() for t in updates["tags"] if t.strip()]

    task.updated_at = utc_now()
    if not was_completed and task.status == "completed":
        log_user_activity(
            db,
            user_id=user_id,
            activity_type="task_completed",
            description=f"Completed task: {task.title}",
            metadata={"title": f"Completed task: {task.title}", "task_id": task.id, "route": "/tasks"},
        )
    else:
        log_user_activity(
            db,
            user_id=user_id,
            activity_type="task_updated",
            description=f"Updated task: {task.title}",
            metadata={"title": f"Updated task: {task.title}", "task_id": task.id, "route": "/tasks"},
        )
    db.commit()
    db.refresh(task)
    return task


def update_task_status(
    db: Session, *, user_id: str, task_id: str, new_status: TaskStatus
) -> Task:
    task = get_user_task(db, user_id=user_id, task_id=task_id)
    task.status = new_status
    task.updated_at = utc_now()

    event_type = "task_completed" if new_status == "completed" else "task_updated"
    label = (
        f"Completed task: {task.title}"
        if new_status == "completed"
        else f"Updated task status: {task.title} → {new_status.replace('_', ' ')}"
    )
    log_user_activity(
        db,
        user_id=user_id,
        activity_type=event_type,
        description=label,
        metadata={"title": label, "task_id": task.id, "status": new_status, "route": "/tasks"},
    )
    db.commit()
    db.refresh(task)
    return task


def delete_user_task(db: Session, *, user_id: str, task_id: str) -> None:
    task = get_user_task(db, user_id=user_id, task_id=task_id)
    db.delete(task)
    db.commit()
