"""Protected Phase 3 AI Agent router: chat, executions, registry, and approvals."""

import json
from collections.abc import Iterator

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.agent.registry import list_agent_definitions
from app.agent.safety import enforce_agent_rate_limit
from app.database.base import iso_utc
from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.agent_execution import AgentExecution
from app.models.approval import PendingApproval
from app.models.user import User
from app.routers.serializers import serialize_message
from app.schemas.agent import (
    AgentChatRequest,
    AgentChatResponse,
    AgentDefinitionOut,
    AgentExecutionOut,
    ApprovalDecisionRequest,
    ApprovalOut,
)
from app.services.ai_service import cancel_execution, resolve_approval, run_agent_chat

router = APIRouter(prefix="/agent", tags=["AI Agent"])


def _serialize_execution(row: AgentExecution) -> AgentExecutionOut:
    return AgentExecutionOut(
        id=row.id,
        user_id=row.user_id,
        conversation_id=row.conversation_id,
        agent_type=row.agent_type,
        user_request=row.user_request,
        status=row.status,
        tools_called=list(row.tools_called or []),
        timeline=list(row.timeline or []),
        actions=list(row.actions or []),
        token_usage=row.token_usage,
        execution_result=row.execution_result,
        error_details=row.error_details,
        started_at=iso_utc(row.started_at),
        completed_at=iso_utc(row.completed_at) if row.completed_at else None,
    )


def _serialize_approval(row: PendingApproval) -> ApprovalOut:
    return ApprovalOut(
        id=row.id,
        execution_id=row.execution_id,
        conversation_id=row.conversation_id,
        action_name=row.action_name,
        risk_level=row.risk_level,
        target_resource=row.target_resource,
        target_id=row.target_id,
        details=dict(row.details or {}),
        reason=row.reason,
        status=row.status,
        result_summary=row.result_summary,
        created_at=iso_utc(row.created_at),
        resolved_at=iso_utc(row.resolved_at) if row.resolved_at else None,
    )


@router.get(
    "/agents",
    response_model=list[AgentDefinitionOut],
    summary="List registered AI agents and tool permissions",
)
def get_registered_agents(
    _current_user: User = Depends(get_current_user),
) -> list[AgentDefinitionOut]:
    return [AgentDefinitionOut(**item) for item in list_agent_definitions()]


@router.post(
    "/chat",
    response_model=AgentChatResponse,
    summary="Run the LangGraph AI agent on a user message",
    dependencies=[Depends(enforce_agent_rate_limit)],
)
def agent_chat(
    payload: AgentChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AgentChatResponse:
    """Execute the real LangGraph workflow with tool calling, memory retrieval, and approval gating."""
    result = run_agent_chat(
        db,
        user=current_user,
        conversation_id=payload.conversation_id,
        message_text=payload.message,
        agent_id=payload.agent_id,
    )
    return AgentChatResponse(
        execution_id=result["execution_id"],
        conversation_id=result["conversation_id"],
        conversation_title=result["conversation_title"],
        agent_id=result["agent_id"],
        message=result["message"],
        user_message=serialize_message(result["user_message"]),
        assistant_message=serialize_message(result["assistant_message"]),
        actions=result["actions"],
        tool_calls=result["tool_calls"],
        timeline=result["timeline"],
        pending_approvals=result["pending_approvals"],
        token_usage=result["token_usage"],
        execution_status=result["execution_status"],
    )


@router.get(
    "/executions",
    response_model=list[AgentExecutionOut],
    summary="List authenticated user's agent execution history",
)
def list_executions(
    limit: int = Query(default=50, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AgentExecutionOut]:
    rows = (
        db.query(AgentExecution)
        .filter(AgentExecution.user_id == current_user.id)
        .order_by(AgentExecution.started_at.desc())
        .limit(limit)
        .all()
    )
    return [_serialize_execution(r) for r in rows]


@router.get(
    "/executions/{execution_id}",
    response_model=AgentExecutionOut,
    summary="Get a single agent execution record",
)
def get_execution(
    execution_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AgentExecutionOut:
    row = (
        db.query(AgentExecution)
        .filter(AgentExecution.id == execution_id, AgentExecution.user_id == current_user.id)
        .first()
    )
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Execution record not found."
        )
    return _serialize_execution(row)


@router.post(
    "/chat/stream",
    summary="Stream real-time LangGraph execution events via Server-Sent Events (SSE)",
    dependencies=[Depends(enforce_agent_rate_limit)],
)
def agent_chat_stream(
    payload: AgentChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    """Emit structured SSE lifecycle events from real backend execution (never exposes prompts/keys)."""
    def _event_stream() -> Iterator[str]:
        def _sse(event_name: str, data: dict) -> str:
            return f"event: {event_name}\ndata: {json.dumps(data, default=str)}\n\n"

        yield _sse("status", {"step": "Starting agent workflow", "status": "running"})
        try:
            result = run_agent_chat(
                db,
                user=current_user,
                conversation_id=payload.conversation_id,
                message_text=payload.message,
                agent_id=payload.agent_id,
            )
            for step in result["timeline"]:
                yield _sse("timeline", step)
            if result["pending_approvals"]:
                yield _sse("approval_required", {"approvals": result["pending_approvals"]})
            yield _sse(
                "complete",
                {
                    "execution_id": result["execution_id"],
                    "conversation_id": result["conversation_id"],
                    "conversation_title": result["conversation_title"],
                    "agent_id": result["agent_id"],
                    "message": result["message"],
                    "execution_status": result["execution_status"],
                    "actions": result["actions"],
                    "tool_calls": result["tool_calls"],
                    "token_usage": result["token_usage"],
                },
            )
        except HTTPException as exc:
            yield _sse("error", {"status_code": exc.status_code, "detail": exc.detail})

    return StreamingResponse(_event_stream(), media_type="text/event-stream")


@router.post(
    "/executions/{execution_id}/cancel",
    response_model=AgentExecutionOut,
    summary="Cancel a running or awaiting-approval execution",
)
def cancel_agent_execution(
    execution_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AgentExecutionOut:
    row = cancel_execution(db, user=current_user, execution_id=execution_id)
    return _serialize_execution(row)


@router.get(
    "/approvals",
    response_model=list[ApprovalOut],
    summary="List pending human approval requests",
)
def list_approvals(
    status_filter: str | None = Query(default="pending", alias="status"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ApprovalOut]:
    query = db.query(PendingApproval).filter(PendingApproval.user_id == current_user.id)
    if status_filter and status_filter != "all":
        query = query.filter(PendingApproval.status == status_filter)
    rows = query.order_by(PendingApproval.created_at.desc()).all()
    return [_serialize_approval(r) for r in rows]


@router.post(
    "/approvals/{approval_id}/decision",
    response_model=ApprovalOut,
    summary="Approve or reject a high-impact agent action",
)
def decide_approval(
    approval_id: str,
    payload: ApprovalDecisionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApprovalOut:
    """Server-enforced confirmation endpoint for destructive/sensitive agent operations."""
    resolved = resolve_approval(
        db,
        user=current_user,
        approval_id=approval_id,
        decision=payload.decision,
    )
    return _serialize_approval(resolved)
