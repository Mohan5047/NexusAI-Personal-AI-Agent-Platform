"""Pydantic v2 request and response schemas for Phase 3 LangGraph agent API."""

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.message import MessageOut


class AgentChatRequest(BaseModel):
    conversation_id: str = Field(..., min_length=1, max_length=64)
    message: str = Field(..., min_length=1, max_length=8000)
    agent_id: str | None = Field(default=None, max_length=64)


class ApprovalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    execution_id: str
    conversation_id: str | None = None
    action_name: str
    risk_level: str
    target_resource: str
    target_id: str | None = None
    details: dict[str, Any] = Field(default_factory=dict)
    reason: str
    status: str
    result_summary: str | None = None
    created_at: str
    resolved_at: str | None = None


class ApprovalDecisionRequest(BaseModel):
    decision: Literal["approve", "reject"]


class AgentChatResponse(BaseModel):
    execution_id: str
    conversation_id: str
    conversation_title: str
    agent_id: str
    message: str
    user_message: MessageOut
    assistant_message: MessageOut
    actions: list[dict[str, Any]] = Field(default_factory=list)
    tool_calls: list[dict[str, Any]] = Field(default_factory=list)
    timeline: list[dict[str, Any]] = Field(default_factory=list)
    pending_approvals: list[dict[str, Any]] = Field(default_factory=list)
    token_usage: dict[str, Any] | None = None
    execution_status: str


class AgentExecutionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    conversation_id: str | None = None
    agent_type: str
    user_request: str
    status: str
    tools_called: list[dict[str, Any]] = Field(default_factory=list)
    timeline: list[dict[str, Any]] = Field(default_factory=list)
    actions: list[dict[str, Any]] = Field(default_factory=list)
    token_usage: dict[str, Any] | None = None
    execution_result: str | None = None
    error_details: str | None = None
    started_at: str
    completed_at: str | None = None


class AgentDefinitionOut(BaseModel):
    id: str
    slug: str
    name: str
    role: str
    description: str
    allowed_tools: list[str]
    icon_name: str
