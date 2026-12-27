"""Typed LangGraph state definition for the NexusAI agent workflow."""

from typing import Any, TypedDict


class AgentGraphState(TypedDict, total=False):
    user_input: str
    agent_id: str
    conversation_id: str
    execution_id: str

    # Context & Memory
    history_messages: list[Any]
    memory_context: str
    retrieved_memory_ids: list[str]

    # Working LangChain message transcript
    lc_messages: list[Any]

    # Tracking & guardrails
    iterations: int
    tool_calls_count: int
    max_iterations: int
    max_tool_calls: int
    should_continue: bool

    # Outputs
    final_message: str
    execution_status: str  # completed | awaiting_approval | failed
    error: str | None
    tool_calls_log: list[dict[str, Any]]
    timeline: list[dict[str, Any]]
    token_usage: dict[str, Any]
