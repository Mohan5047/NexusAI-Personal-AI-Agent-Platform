"""Protected Message persistence endpoints within user conversations."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.routers.serializers import serialize_conversation, serialize_message
from app.schemas.conversation import ConversationOut
from app.schemas.message import MessageCreate, MessageOut, MessageSendResponse
from app.services.conversation_service import (
    add_message_exchange,
    clear_conversation_messages,
    list_conversation_messages,
)

router = APIRouter(prefix="/conversations", tags=["Messages"])


@router.get(
    "/{conversation_id}/messages",
    response_model=list[MessageOut],
    summary="List messages in a conversation",
)
def list_messages(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[MessageOut]:
    """Return ordered messages for a conversation owned by the authenticated user."""
    rows = list_conversation_messages(
        db, user_id=current_user.id, conversation_id=conversation_id
    )
    return [serialize_message(row) for row in rows]


@router.post(
    "/{conversation_id}/messages",
    response_model=MessageSendResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Send a message and store simulated assistant reply",
)
def send_message(
    conversation_id: str,
    payload: MessageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageSendResponse:
    """Persist the user message and a clearly labeled mock assistant reply in PostgreSQL."""
    user_msg, assistant_msg, title = add_message_exchange(
        db,
        user=current_user,
        conversation_id=conversation_id,
        content=payload.content,
        agent_id=payload.agent_id,
    )
    return MessageSendResponse(
        user_message=serialize_message(user_msg),
        assistant_message=serialize_message(assistant_msg),
        conversation_title=title,
    )


@router.delete(
    "/{conversation_id}/messages",
    response_model=ConversationOut,
    summary="Clear all messages inside a conversation",
)
def clear_messages(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConversationOut:
    """Remove every message from a conversation owned by the authenticated user."""
    conv = clear_conversation_messages(
        db, user_id=current_user.id, conversation_id=conversation_id
    )
    return serialize_conversation(conv)
