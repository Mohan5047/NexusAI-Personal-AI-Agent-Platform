"""Memory CRUD business logic with strict per-user data isolation."""

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.database.base import utc_now
from app.models.memory import Memory
from app.schemas.memory import MemoryCreate, MemoryUpdate
from app.services.activity_service import log_user_activity
from app.utils.id import generate_id


def list_user_memories(
    db: Session,
    *,
    user_id: str,
    category: str | None = None,
    search: str | None = None,
) -> list[Memory]:
    query = db.query(Memory).filter(Memory.user_id == user_id)
    if category:
        query = query.filter(Memory.category == category)
    rows = query.order_by(Memory.updated_at.desc()).all()

    if search and search.strip():
        needle = search.strip().lower()
        rows = [
            row
            for row in rows
            if needle in row.title.lower()
            or needle in row.content.lower()
            or any(needle in t.lower() for t in (row.tags or []))
        ]
    return rows


def get_user_memory(db: Session, *, user_id: str, memory_id: str) -> Memory:
    memory = db.query(Memory).filter(Memory.id == memory_id, Memory.user_id == user_id).first()
    if not memory:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Memory not found")
    return memory


def create_user_memory(db: Session, *, user_id: str, payload: MemoryCreate) -> Memory:
    now = utc_now()
    memory = Memory(
        id=generate_id("mem"),
        user_id=user_id,
        title=payload.title.strip(),
        content=payload.content.strip(),
        category=payload.category,
        tags=[t.strip().lower() for t in payload.tags if t.strip()],
        created_at=now,
        updated_at=now,
    )
    db.add(memory)
    log_user_activity(
        db,
        user_id=user_id,
        activity_type="memory_created",
        description=f"Added memory: {memory.title} ({memory.category})",
        metadata={
            "title": f"Added memory: {memory.title}",
            "memory_id": memory.id,
            "category": memory.category,
            "route": "/memory",
        },
    )
    db.commit()
    db.refresh(memory)
    return memory


def update_user_memory(
    db: Session, *, user_id: str, memory_id: str, payload: MemoryUpdate
) -> Memory:
    memory = get_user_memory(db, user_id=user_id, memory_id=memory_id)
    updates = payload.model_dump(exclude_unset=True)
    if "title" in updates and updates["title"] is not None:
        memory.title = updates["title"].strip()
    if "content" in updates and updates["content"] is not None:
        memory.content = updates["content"].strip()
    if "category" in updates and updates["category"] is not None:
        memory.category = updates["category"]
    if "tags" in updates and updates["tags"] is not None:
        memory.tags = [t.strip().lower() for t in updates["tags"] if t.strip()]

    memory.updated_at = utc_now()
    db.commit()
    db.refresh(memory)
    return memory


def delete_user_memory(db: Session, *, user_id: str, memory_id: str) -> None:
    memory = get_user_memory(db, user_id=user_id, memory_id=memory_id)
    db.delete(memory)
    db.commit()
