"""Protected Memory CRUD endpoints with category and search filtering."""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.routers.serializers import serialize_memory
from app.schemas.memory import MemoryCategory, MemoryCreate, MemoryOut, MemoryUpdate
from app.services.memory_service import (
    create_user_memory,
    delete_user_memory,
    list_user_memories,
    update_user_memory,
)

router = APIRouter(prefix="/memories", tags=["Memories"])


@router.get("", response_model=list[MemoryOut], summary="List user memories")
def list_memories(
    category: MemoryCategory | None = Query(default=None),
    search: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[MemoryOut]:
    """Return memories owned by the authenticated user filtered by category or search term."""
    rows = list_user_memories(
        db, user_id=current_user.id, category=category, search=search
    )
    return [serialize_memory(row) for row in rows]


@router.post(
    "",
    response_model=MemoryOut,
    status_code=status.HTTP_201_CREATED,
    summary="Create a memory record",
)
def create_memory(
    payload: MemoryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MemoryOut:
    """Persist a new memory entry for the authenticated user."""
    return serialize_memory(create_user_memory(db, user_id=current_user.id, payload=payload))


@router.put("/{memory_id}", response_model=MemoryOut, summary="Update a memory record")
def update_memory(
    memory_id: str,
    payload: MemoryUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MemoryOut:
    """Update an existing memory owned by the authenticated user."""
    return serialize_memory(
        update_user_memory(db, user_id=current_user.id, memory_id=memory_id, payload=payload)
    )


@router.delete(
    "/{memory_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a memory record",
)
def delete_memory(
    memory_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Delete a memory record owned by the authenticated user."""
    delete_user_memory(db, user_id=current_user.id, memory_id=memory_id)
