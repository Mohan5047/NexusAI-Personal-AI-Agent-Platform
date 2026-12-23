"""Memory bank CRUD endpoints with category and search filtering."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models import MemoryItemModel, utc_now
from app.routers.serializers import serialize_memory
from app.schemas import MemoryCategory, MemoryCreate, MemoryOut, MemoryUpdate
from app.services.activity import generate_id, record_activity

router = APIRouter(prefix="/memories", tags=["Memory"])


@router.get("", response_model=list[MemoryOut])
def list_memories(
    category: MemoryCategory | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[MemoryOut]:
    query = db.query(MemoryItemModel)
    if category:
        query = query.filter(MemoryItemModel.category == category)
    rows = query.order_by(MemoryItemModel.updated_at.desc()).all()

    if search and search.strip():
        needle = search.strip().lower()
        rows = [
            row
            for row in rows
            if needle in row.title.lower()
            or needle in row.content.lower()
            or any(needle in t.lower() for t in (row.tags or []))
        ]
    return [serialize_memory(row) for row in rows]


@router.get("/{memory_id}", response_model=MemoryOut)
def get_memory(memory_id: str, db: Session = Depends(get_db)) -> MemoryOut:
    memory = db.get(MemoryItemModel, memory_id)
    if not memory:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Memory not found")
    return serialize_memory(memory)


@router.post("", response_model=MemoryOut, status_code=status.HTTP_201_CREATED)
def create_memory(payload: MemoryCreate, db: Session = Depends(get_db)) -> MemoryOut:
    now = utc_now()
    memory = MemoryItemModel(
        id=generate_id("mem"),
        title=payload.title.strip(),
        content=payload.content.strip(),
        category=payload.category,
        tags=[t.strip().lower() for t in payload.tags if t.strip()],
        created_at=now,
        updated_at=now,
    )
    db.add(memory)
    record_activity(
        db,
        event_type="agent_activity",
        title=f"Added memory: {memory.title}",
        description=f"Category: {memory.category}",
        route="/memory",
    )
    db.commit()
    db.refresh(memory)
    return serialize_memory(memory)


@router.patch("/{memory_id}", response_model=MemoryOut)
def update_memory(
    memory_id: str, payload: MemoryUpdate, db: Session = Depends(get_db)
) -> MemoryOut:
    memory = db.get(MemoryItemModel, memory_id)
    if not memory:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Memory not found")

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
    return serialize_memory(memory)


@router.delete("/{memory_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_memory(memory_id: str, db: Session = Depends(get_db)) -> None:
    memory = db.get(MemoryItemModel, memory_id)
    if not memory:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Memory not found")
    db.delete(memory)
    db.commit()
