"""Task CRUD endpoints with filtering, search, and completion toggle."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models import TaskModel, utc_now
from app.routers.serializers import serialize_task
from app.schemas import TaskCreate, TaskOut, TaskPriority, TaskStatus, TaskUpdate
from app.services.activity import generate_id, record_activity

router = APIRouter(prefix="/tasks", tags=["Tasks"])


@router.get("", response_model=list[TaskOut])
def list_tasks(
    status_filter: TaskStatus | None = Query(default=None, alias="status"),
    priority: TaskPriority | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[TaskOut]:
    query = db.query(TaskModel)
    if status_filter:
        query = query.filter(TaskModel.status == status_filter)
    if priority:
        query = query.filter(TaskModel.priority == priority)
    rows = query.order_by(TaskModel.due_date.asc(), TaskModel.updated_at.desc()).all()

    if search and search.strip():
        needle = search.strip().lower()
        rows = [
            row
            for row in rows
            if needle in row.title.lower()
            or needle in row.description.lower()
            or any(needle in t.lower() for t in (row.tags or []))
        ]
    return [serialize_task(row) for row in rows]


@router.get("/{task_id}", response_model=TaskOut)
def get_task(task_id: str, db: Session = Depends(get_db)) -> TaskOut:
    task = db.get(TaskModel, task_id)
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    return serialize_task(task)


@router.post("", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
def create_task(payload: TaskCreate, db: Session = Depends(get_db)) -> TaskOut:
    now = utc_now()
    task = TaskModel(
        id=generate_id("task"),
        title=payload.title.strip(),
        description=payload.description.strip(),
        priority=payload.priority,
        status=payload.status,
        due_date=payload.dueDate,
        tags=[t.strip().lower() for t in payload.tags if t.strip()],
        created_at=now,
        updated_at=now,
    )
    db.add(task)
    record_activity(
        db,
        event_type="task_created",
        title=f"Created task: {task.title}",
        description=f"Priority: {task.priority.upper()} • Due {task.due_date}",
        route="/tasks",
    )
    db.commit()
    db.refresh(task)
    return serialize_task(task)


@router.patch("/{task_id}", response_model=TaskOut)
def update_task(task_id: str, payload: TaskUpdate, db: Session = Depends(get_db)) -> TaskOut:
    task = db.get(TaskModel, task_id)
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")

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
    if "dueDate" in updates and updates["dueDate"] is not None:
        task.due_date = updates["dueDate"]
    if "tags" in updates and updates["tags"] is not None:
        task.tags = [t.strip().lower() for t in updates["tags"] if t.strip()]

    task.updated_at = utc_now()
    if not was_completed and task.status == "completed":
        record_activity(
            db,
            event_type="task_completed",
            title=f"Completed task: {task.title}",
            description="Status updated to Completed.",
            route="/tasks",
        )

    db.commit()
    db.refresh(task)
    return serialize_task(task)


@router.post("/{task_id}/toggle", response_model=TaskOut)
def toggle_task_complete(task_id: str, db: Session = Depends(get_db)) -> TaskOut:
    task = db.get(TaskModel, task_id)
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")

    task.status = "pending" if task.status == "completed" else "completed"
    task.updated_at = utc_now()
    if task.status == "completed":
        record_activity(
            db,
            event_type="task_completed",
            title=f"Completed task: {task.title}",
            description="Marked complete from workspace.",
            route="/tasks",
        )
    db.commit()
    db.refresh(task)
    return serialize_task(task)


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: str, db: Session = Depends(get_db)) -> None:
    task = db.get(TaskModel, task_id)
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    db.delete(task)
    db.commit()
