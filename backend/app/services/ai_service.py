"""Centralized AI agent execution service powered by LangGraph and real LLM calls."""

import logging
from typing import Any, Callable

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.agent.graph import build_agent_graph
from app.agent.orchestrator import select_agent_for_request
from app.agent.registry import get_agent_definition
from app.agent.tools import execute_approved_action
from app.agent.tools.context import ToolRuntimeContext
from app.core.ai_config import AIConfigurationError, AIProviderError
from app.core.config import get_settings
from app.database.base import utc_now
from app.models.agent_execution import AgentExecution
from app.models.approval import PendingApproval
from app.models.message import Message
from app.models.user import User
from app.services.activity_service import log_user_activity
from app.services.conversation_service import _auto_title, get_user_conversation
from app.utils.id import generate_id

logger = logging.getLogger(__name__)


def run_agent_chat(
    db: Session,
    *,
    user: User,
    conversation_id: str,
    message_text: str,
    agent_id: str | None = None,
    llm_factory: Callable[[list[Any]], Any] | None = None,
) -> dict[str, Any]:
    """Execute the LangGraph agent workflow, persist messages + history, and return structured result.

    Raises HTTP 503 if no LLM provider is configured (never returns fake/mock responses in production).
    """
    settings = get_settings()
    if llm_factory is None and not settings.ai_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "AI provider is not configured. Set AI_API_KEY and AI_MODEL in backend/.env "
                "to enable the live LangGraph AI agent."
            ),
        )

    conv = get_user_conversation(db, user_id=user.id, conversation_id=conversation_id)
    decision = select_agent_for_request(
        message_text,
        requested_agent_id=agent_id,
        max_depth=settings.ai_max_delegation_depth,
    )
    agent_def = decision.primary_agent
    conv.agent_id = agent_def.id

    trimmed = message_text.strip()
    if not trimmed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Message cannot be empty."
        )

    if len(conv.messages) == 0:
        conv.title = _auto_title(trimmed)

    execution = AgentExecution(
        id=generate_id("exec"),
        user_id=user.id,
        conversation_id=conv.id,
        agent_type=agent_def.id,
        user_request=trimmed,
        status="running",
        tools_called=[],
        timeline=[],
        actions=[],
        started_at=utc_now(),
    )
    db.add(execution)
    db.commit()
    db.refresh(execution)

    ctx = ToolRuntimeContext(
        db=db,
        user=user,
        execution_id=execution.id,
        conversation_id=conv.id,
        allowed_tools=set(agent_def.allowed_tools),
    )

    graph = build_agent_graph(
        db=db,
        ctx=ctx,
        agent_def=agent_def,
        llm_factory=llm_factory,
    )

    initial_state = {
        "user_input": trimmed,
        "agent_id": agent_def.id,
        "conversation_id": conv.id,
        "execution_id": execution.id,
        "max_iterations": settings.ai_max_graph_iterations,
        "max_tool_calls": settings.ai_max_tool_calls,
        "iterations": 0,
        "tool_calls_count": 0,
        "tool_calls_log": [],
        "timeline": [],
    }

    try:
        final_state = graph.invoke(initial_state)
    except AIConfigurationError as exc:
        execution.status = "failed"
        execution.error_details = str(exc)
        execution.completed_at = utc_now()
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc
    except AIProviderError as exc:
        execution.status = "failed"
        execution.error_details = str(exc)
        execution.completed_at = utc_now()
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
        ) from exc
    except Exception as exc:
        logger.exception("Unhandled error in LangGraph execution=%s", execution.id)
        execution.status = "failed"
        execution.error_details = f"{exc.__class__.__name__}: {exc}"
        execution.completed_at = utc_now()
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred during agent execution.",
        ) from exc

    # Persist user and assistant messages after graph finishes
    user_msg = Message(
        id=generate_id("msg"),
        conversation_id=conv.id,
        user_id=user.id,
        role="user",
        content=trimmed,
        agent_id=None,
        created_at=utc_now(),
    )
    assistant_text = final_state.get("final_message") or ""
    assistant_msg = Message(
        id=generate_id("msg"),
        conversation_id=conv.id,
        user_id=user.id,
        role="assistant",
        content=assistant_text,
        agent_id=agent_def.id,
        created_at=utc_now(),
    )
    db.add(user_msg)
    db.add(assistant_msg)
    conv.updated_at = assistant_msg.created_at

    # Update execution tracking record
    exec_status = final_state.get("execution_status") or "completed"
    execution.status = exec_status
    execution.tools_called = final_state.get("tool_calls_log") or []
    execution.timeline = final_state.get("timeline") or []
    execution.actions = ctx.actions
    execution.token_usage = final_state.get("token_usage")
    execution.execution_result = assistant_text
    execution.error_details = final_state.get("error")
    execution.completed_at = utc_now()

    log_user_activity(
        db,
        user_id=user.id,
        activity_type="agent_activity",
        description=f"{agent_def.name} ({exec_status}): \"{trimmed[:60]}\"",
        metadata={
            "title": f"{agent_def.name} executed",
            "execution_id": execution.id,
            "conversation_id": conv.id,
            "status": exec_status,
            "route": "/assistant",
        },
    )
    db.commit()
    db.refresh(execution)
    db.refresh(user_msg)
    db.refresh(assistant_msg)

    return {
        "execution_id": execution.id,
        "conversation_id": conv.id,
        "conversation_title": conv.title,
        "agent_id": agent_def.id,
        "message": assistant_text,
        "user_message": user_msg,
        "assistant_message": assistant_msg,
        "actions": ctx.actions,
        "tool_calls": execution.tools_called,
        "timeline": execution.timeline,
        "pending_approvals": ctx.approvals_created,
        "token_usage": execution.token_usage,
        "execution_status": exec_status,
    }


def resolve_approval(
    db: Session,
    *,
    user: User,
    approval_id: str,
    decision: str,
) -> PendingApproval:
    """Enforce human approval decision strictly server-side before running high-impact actions."""
    approval = (
        db.query(PendingApproval)
        .filter(PendingApproval.id == approval_id, PendingApproval.user_id == user.id)
        .first()
    )
    if not approval:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Approval request not found."
        )
    if approval.status != "pending":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Approval request has already been resolved ({approval.status}).",
        )

    # Enforce approval expiration strictly server-side
    if approval.expires_at is not None:
        exp = approval.expires_at
        now = utc_now()
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=now.tzinfo)
        if now > exp:
            approval.status = "expired"
            approval.result_summary = "Approval request expired before confirmation."
            approval.resolved_at = now
            execution = db.get(AgentExecution, approval.execution_id)
            if execution and execution.status == "awaiting_approval":
                execution.status = "cancelled"
                execution.completed_at = now
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_410_GONE,
                detail="This approval request has expired. Please request the action again.",
            )

    execution = db.get(AgentExecution, approval.execution_id)

    if decision == "reject":
        approval.status = "rejected"
        approval.result_summary = f"Cancelled by user: {approval.target_resource}."
        approval.resolved_at = utc_now()
        if execution:
            execution.status = "cancelled"
            execution.completed_at = utc_now()
        db.commit()
        db.refresh(approval)
        return approval

    if decision == "approve":
        try:
            summary = execute_approved_action(db, user=user, approval=approval)
            approval.status = "approved"
            approval.result_summary = summary
            approval.resolved_at = utc_now()
            if execution:
                execution.status = "completed"
                execution.actions = [
                    *(execution.actions or []),
                    {
                        "type": approval.action_name,
                        "summary": summary,
                        "resource_id": approval.target_id,
                        "timestamp": utc_now().isoformat(),
                    },
                ]
                execution.completed_at = utc_now()
            db.commit()
            db.refresh(approval)
            return approval
        except Exception as exc:
            approval.status = "failed"
            approval.result_summary = f"Execution failed: {exc}"
            approval.resolved_at = utc_now()
            if execution:
                execution.status = "failed"
                execution.error_details = str(exc)
                execution.completed_at = utc_now()
            db.commit()
            db.refresh(approval)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Approved action failed: {exc}",
            ) from exc

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Decision must be 'approve' or 'reject'.",
    )


def cancel_execution(db: Session, *, user: User, execution_id: str) -> AgentExecution:
    """Cancel a pending, running, or awaiting_approval execution belonging to the user."""
    execution = (
        db.query(AgentExecution)
        .filter(AgentExecution.id == execution_id, AgentExecution.user_id == user.id)
        .first()
    )
    if not execution:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Execution record not found."
        )
    if execution.status in {"completed", "failed", "cancelled"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Execution cannot be cancelled from status '{execution.status}'.",
        )
    now = utc_now()
    execution.status = "cancelled"
    execution.completed_at = now
    db.query(PendingApproval).filter(
        PendingApproval.execution_id == execution.id,
        PendingApproval.status == "pending",
    ).update({"status": "rejected", "resolved_at": now, "result_summary": "Parent execution cancelled."})
    db.commit()
    db.refresh(execution)
    return execution
