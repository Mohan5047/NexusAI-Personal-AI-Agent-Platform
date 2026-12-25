"""Protected Conversation management endpoints."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.routers.serializers import serialize_conversation
from app.schemas.conversation import (
    ConversationCreate,
    ConversationOut,
    ConversationUpdate,
)
from app.services.conversation_service import (
    create_user_conversation,
    delete_user_conversation,
    get_user_conversation,
    list_user_conversations,
    rename_user_conversation,
)

router = APIRouter(prefix="/conversations", tags=["Conversations"])


@router.get("", response_model=list[ConversationOut], summary="List user conversations")
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ConversationOut]:
    """Return all conversations owned by the authenticated user."""
    convs = list_user_conversations(db, user_id=current_user.id)
    return [serialize_conversation(conv) for conv in convs]


@router.post(
    "",
    response_model=ConversationOut,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new conversation",
)
def create_conversation(
    payload: ConversationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConversationOut:
    """Start a new conversation thread owned by the authenticated user."""
    return serialize_conversation(
        create_user_conversation(db, user_id=current_user.id, payload=payload)
    )


@router.get(
    "/{conversation_id}",
    response_model=ConversationOut,
    summary="Get conversation and its ordered messages",
)
def get_conversation(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConversationOut:
    """Fetch a conversation belonging to the authenticated user."""
    return serialize_conversation(
        get_user_conversation(db, user_id=current_user.id, conversation_id=conversation_id)
    )


@router.put(
    "/{conversation_id}",
    response_model=ConversationOut,
    summary="Rename a conversation",
)
def rename_conversation(
    conversation_id: str,
    payload: ConversationUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConversationOut:
    """Update the title of an authenticated user's conversation."""
    return serialize_conversation(
        rename_user_conversation(
            db, user_id=current_user.id, conversation_id=conversation_id, payload=payload
        )
    )


@router.delete(
    "/{conversation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a conversation",
)
def delete_conversation(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Delete a conversation and cascade-delete all of its messages."""
    delete_user_conversation(db, user_id=current_user.id, conversation_id=conversation_id)
