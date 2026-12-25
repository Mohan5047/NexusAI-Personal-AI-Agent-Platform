"""Conversation and message persistence service with user data isolation."""

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.database.base import utc_now
from app.models.conversation import Conversation
from app.models.memory import Memory
from app.models.message import Message
from app.models.user import User
from app.schemas.conversation import ConversationCreate, ConversationUpdate
from app.services.activity_service import log_user_activity
from app.utils.id import generate_id

AGENT_NAMES = {
    "agent-personal": "Personal Assistant",
    "agent-research": "Research Agent",
    "agent-coding": "Coding Assistant",
    "agent-study": "Study Planner",
    "agent-productivity": "Productivity Agent",
}


def _auto_title(prompt: str) -> str:
    clean = " ".join(prompt.strip().split())
    return clean if len(clean) <= 44 else f"{clean[:44].rstrip()}…"


def _build_mock_assistant_reply(
    *,
    prompt: str,
    agent_id: str,
    memories: list[Memory],
    response_style: str = "balanced",
) -> str:
    """Simulated assistant reply persisted in PostgreSQL (real LLM arrives in Phase 3)."""
    agent_name = AGENT_NAMES.get(agent_id, "Personal Assistant")
    lower = prompt.lower()
    note = (
        f"\n\n_Simulated response from {agent_name} (Phase 2 mock mode — persisted in database). "
        f"Referenced {min(len(memories), 3)} saved memories ({response_style} style)._"
        if memories
        else f"\n\n_Simulated response from {agent_name} (Phase 2 mock mode — persisted in database; live LLM arrives in Phase 3)._"
    )

    if any(k in lower for k in ("plan my day", "schedule", "agenda")):
        return (
            f"Here is a structured daily plan from **{agent_name}**:\n\n"
            "- **09:00 – 11:30:** Deep work on your highest-priority task.\n"
            "- **11:30 – 12:15:** Batch replies and review **My Tasks**.\n"
            "- **13:30 – 15:30:** Collaborative engineering, docs, or research.\n"
            "- **16:00 – 16:30:** Log takeaways in **Memory** and prep tomorrow."
            f"{note}"
        )
    if any(k in lower for k in ("roadmap", "project")):
        return (
            f"4-phase execution roadmap from **{agent_name}**:\n\n"
            "1. **Scope & UI:** Confirm flows and TypeScript contracts.\n"
            "2. **Backend & DB:** FastAPI + PostgreSQL + JWT authentication.\n"
            "3. **AI Layer:** Server-side LLM streaming and LangGraph tools.\n"
            "4. **Launch:** Automated tests, security hardening, and monitoring."
            f"{note}"
        )
    return (
        f"Saved your message under **{agent_name}**:\n\n"
        f"> \"{prompt.strip()}\"\n\n"
        "You can track follow-up items in **My Tasks** or store persistent facts in **Memory**."
        f"{note}"
    )


def list_user_conversations(db: Session, *, user_id: str) -> list[Conversation]:
    return (
        db.query(Conversation)
        .filter(Conversation.user_id == user_id)
        .order_by(Conversation.updated_at.desc())
        .all()
    )


def get_user_conversation(
    db: Session, *, user_id: str, conversation_id: str
) -> Conversation:
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id, Conversation.user_id == user_id)
        .first()
    )
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found"
        )
    return conv


def create_user_conversation(
    db: Session, *, user_id: str, payload: ConversationCreate
) -> Conversation:
    now = utc_now()
    conv = Conversation(
        id=generate_id("conv"),
        user_id=user_id,
        title=payload.title.strip() or "New conversation",
        agent_id=payload.agent_id,
        created_at=now,
        updated_at=now,
    )
    db.add(conv)
    log_user_activity(
        db,
        user_id=user_id,
        activity_type="conversation",
        description=f"Started conversation: {conv.title}",
        metadata={
            "title": f"Started conversation: {conv.title}",
            "conversation_id": conv.id,
            "route": "/assistant",
        },
    )
    db.commit()
    db.refresh(conv)
    return conv


def rename_user_conversation(
    db: Session, *, user_id: str, conversation_id: str, payload: ConversationUpdate
) -> Conversation:
    conv = get_user_conversation(db, user_id=user_id, conversation_id=conversation_id)
    conv.title = payload.title.strip()
    conv.updated_at = utc_now()
    db.commit()
    db.refresh(conv)
    return conv


def delete_user_conversation(
    db: Session, *, user_id: str, conversation_id: str
) -> None:
    conv = get_user_conversation(db, user_id=user_id, conversation_id=conversation_id)
    db.delete(conv)
    db.commit()


def list_conversation_messages(
    db: Session, *, user_id: str, conversation_id: str
) -> list[Message]:
    # Enforces ownership check before reading messages
    get_user_conversation(db, user_id=user_id, conversation_id=conversation_id)
    return (
        db.query(Message)
        .filter(Message.conversation_id == conversation_id, Message.user_id == user_id)
        .order_by(Message.created_at.asc())
        .all()
    )


def clear_conversation_messages(
    db: Session, *, user_id: str, conversation_id: str
) -> Conversation:
    conv = get_user_conversation(db, user_id=user_id, conversation_id=conversation_id)
    db.query(Message).filter(
        Message.conversation_id == conversation_id, Message.user_id == user_id
    ).delete()
    conv.updated_at = utc_now()
    db.commit()
    db.refresh(conv)
    return conv


def add_message_exchange(
    db: Session,
    *,
    user: User,
    conversation_id: str,
    content: str,
    agent_id: str | None = None,
) -> tuple[Message, Message, str]:
    conv = get_user_conversation(db, user_id=user.id, conversation_id=conversation_id)
    trimmed = content.strip()
    if not trimmed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Message content cannot be empty."
        )

    resolved_agent = agent_id or conv.agent_id
    conv.agent_id = resolved_agent
    if len(conv.messages) == 0:
        conv.title = _auto_title(trimmed)

    user_msg = Message(
        id=generate_id("msg"),
        conversation_id=conv.id,
        user_id=user.id,
        role="user",
        content=trimmed,
        agent_id=None,
        created_at=utc_now(),
    )
    db.add(user_msg)

    ai_prefs = (user.preferences or {}).get("aiPreferences", {})
    include_memory = bool(ai_prefs.get("includeMemoryContext", True))
    response_style = str(ai_prefs.get("responseStyle", "balanced"))
    memories = (
        db.query(Memory).filter(Memory.user_id == user.id).limit(5).all()
        if include_memory
        else []
    )

    reply_text = _build_mock_assistant_reply(
        prompt=trimmed,
        agent_id=resolved_agent,
        memories=memories,
        response_style=response_style,
    )
    assistant_msg = Message(
        id=generate_id("msg"),
        conversation_id=conv.id,
        user_id=user.id,
        role="assistant",
        content=reply_text,
        agent_id=resolved_agent,
        created_at=utc_now(),
    )
    db.add(assistant_msg)
    conv.updated_at = assistant_msg.created_at

    snippet = f"{trimmed[:60]}…" if len(trimmed) > 60 else trimmed
    log_user_activity(
        db,
        user_id=user.id,
        activity_type="conversation",
        description=f"Chatted with {AGENT_NAMES.get(resolved_agent, 'Assistant')}: \"{snippet}\"",
        metadata={
            "title": f"Chatted with {AGENT_NAMES.get(resolved_agent, 'Assistant')}",
            "conversation_id": conv.id,
            "route": "/assistant",
        },
    )
    db.commit()
    db.refresh(user_msg)
    db.refresh(assistant_msg)
    db.refresh(conv)
    return user_msg, assistant_msg, conv.title
