"""Conversation threads and simulated AI assistant chat endpoints."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.seed import DEMO_AGENTS
from app.db.session import get_db
from app.models import ConversationModel, MemoryItemModel, MessageModel, SettingsModel, utc_now
from app.routers.serializers import serialize_conversation, serialize_message
from app.schemas import (
    ConversationCreate,
    ConversationOut,
    SendMessageRequest,
    SendMessageResponse,
)
from app.services.activity import generate_id, record_activity
from app.services.ai_service import create_conversation_title, generate_assistant_reply

router = APIRouter(prefix="/conversations", tags=["AI Assistant"])


def _agent_name(agent_id: str) -> str:
    for agent in DEMO_AGENTS:
        if agent["id"] == agent_id:
            return agent["name"]
    return "Personal Assistant"


@router.get("", response_model=list[ConversationOut])
def list_conversations(db: Session = Depends(get_db)) -> list[ConversationOut]:
    rows = db.query(ConversationModel).order_by(ConversationModel.updated_at.desc()).all()
    return [serialize_conversation(row) for row in rows]


@router.post("", response_model=ConversationOut, status_code=status.HTTP_201_CREATED)
def create_conversation(
    payload: ConversationCreate, db: Session = Depends(get_db)
) -> ConversationOut:
    now = utc_now()
    conv = ConversationModel(
        id=generate_id("conv"),
        title=payload.title.strip() or "New conversation",
        agent_id=payload.agentId,
        created_at=now,
        updated_at=now,
    )
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return serialize_conversation(conv)


@router.get("/{conversation_id}", response_model=ConversationOut)
def get_conversation(conversation_id: str, db: Session = Depends(get_db)) -> ConversationOut:
    conv = db.get(ConversationModel, conversation_id)
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    return serialize_conversation(conv)


@router.post("/{conversation_id}/messages", response_model=SendMessageResponse)
def send_message(
    conversation_id: str,
    payload: SendMessageRequest,
    db: Session = Depends(get_db),
) -> SendMessageResponse:
    conv = db.get(ConversationModel, conversation_id)
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")

    prompt = payload.prompt.strip()
    if not prompt:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Prompt cannot be empty")

    agent_id = payload.agentId or conv.agent_id
    conv.agent_id = agent_id
    if len(conv.messages) == 0:
        conv.title = create_conversation_title(prompt)

    now = utc_now()
    user_msg = MessageModel(
        id=generate_id("msg"),
        conversation_id=conv.id,
        role="user",
        content=prompt,
        timestamp=now,
    )
    db.add(user_msg)

    settings_row = db.get(SettingsModel, "default")
    ai_prefs = settings_row.ai_preferences if settings_row else {}
    include_memory = bool(ai_prefs.get("includeMemoryContext", True))
    response_style = str(ai_prefs.get("responseStyle", "balanced"))
    memories = db.query(MemoryItemModel).limit(5).all() if include_memory else []

    reply_text = generate_assistant_reply(
        prompt=prompt,
        agent_id=agent_id,
        response_style=response_style,
        include_memory_context=include_memory,
        memories=memories,
    )
    assistant_msg = MessageModel(
        id=generate_id("msg"),
        conversation_id=conv.id,
        role="assistant",
        content=reply_text,
        agent_id=agent_id,
        timestamp=utc_now(),
    )
    db.add(assistant_msg)
    conv.updated_at = assistant_msg.timestamp

    snippet = f"{prompt[:68]}…" if len(prompt) > 68 else prompt
    record_activity(
        db,
        event_type="conversation",
        title=f"Chatted with {_agent_name(agent_id)}",
        description=f'"{snippet}"',
        route="/assistant",
    )

    db.commit()
    db.refresh(conv)
    db.refresh(user_msg)
    db.refresh(assistant_msg)
    return SendMessageResponse(
        conversation=serialize_conversation(conv),
        userMessage=serialize_message(user_msg),
        assistantMessage=serialize_message(assistant_msg),
    )


@router.post("/{conversation_id}/regenerate", response_model=ConversationOut)
def regenerate_last_reply(
    conversation_id: str, db: Session = Depends(get_db)
) -> ConversationOut:
    conv = db.get(ConversationModel, conversation_id)
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")

    last_user = next((m for m in reversed(conv.messages) if m.role == "user"), None)
    if not last_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No user prompt found to regenerate",
        )

    if conv.messages and conv.messages[-1].role == "assistant":
        db.delete(conv.messages[-1])
        db.flush()

    settings_row = db.get(SettingsModel, "default")
    ai_prefs = settings_row.ai_preferences if settings_row else {}
    include_memory = bool(ai_prefs.get("includeMemoryContext", True))
    response_style = str(ai_prefs.get("responseStyle", "balanced"))
    memories = db.query(MemoryItemModel).limit(5).all() if include_memory else []

    new_reply = MessageModel(
        id=generate_id("msg"),
        conversation_id=conv.id,
        role="assistant",
        content=generate_assistant_reply(
            prompt=last_user.content,
            agent_id=conv.agent_id,
            response_style=response_style,
            include_memory_context=include_memory,
            memories=memories,
        ),
        agent_id=conv.agent_id,
        timestamp=utc_now(),
    )
    db.add(new_reply)
    conv.updated_at = new_reply.timestamp
    db.commit()
    db.refresh(conv)
    return serialize_conversation(conv)


@router.delete("/{conversation_id}/messages", response_model=ConversationOut)
def clear_conversation_messages(
    conversation_id: str, db: Session = Depends(get_db)
) -> ConversationOut:
    conv = db.get(ConversationModel, conversation_id)
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    db.query(MessageModel).filter_by(conversation_id=conversation_id).delete()
    conv.updated_at = utc_now()
    db.commit()
    db.refresh(conv)
    return serialize_conversation(conv)


@router.delete("/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(conversation_id: str, db: Session = Depends(get_db)) -> None:
    conv = db.get(ConversationModel, conversation_id)
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    db.delete(conv)
    db.commit()
