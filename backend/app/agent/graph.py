"""LangGraph state-based agent workflow with tool execution, safety guards, and recovery."""

import json
import logging
from typing import Any, Callable

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage, ToolMessage
from langgraph.graph import END, START, StateGraph
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.agent.memory_retrieval import format_memories_for_prompt, retrieve_relevant_memories
from app.agent.registry import AgentDefinition
from app.agent.safety import get_tool_risk, wrap_untrusted_content
from app.agent.state import AgentGraphState
from app.agent.tools import build_agent_tools
from app.agent.tools.context import ToolRuntimeContext
from app.core.ai_config import (
    AIConfigurationError,
    AIProviderError,
    TokenUsage,
    build_chat_model,
    extract_token_usage,
)
from app.core.config import get_settings
from app.database.base import utc_now
from app.models.message import Message

logger = logging.getLogger(__name__)


def _timeline_step(step: str, status: str = "completed", detail: str = "") -> dict[str, Any]:
    return {
        "step": step,
        "status": status,
        "detail": detail,
        "timestamp": utc_now().isoformat(),
    }


def _extract_text(content: Any) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts = []
        for item in content:
            if isinstance(item, str):
                parts.append(item)
            elif isinstance(item, dict) and item.get("text"):
                parts.append(str(item["text"]))
        return "\n".join(parts)
    return str(content or "")


def build_agent_graph(
    *,
    db: Session,
    ctx: ToolRuntimeContext,
    agent_def: AgentDefinition,
    llm_factory: Callable[[list[Any]], Any] | None = None,
):
    """Compile a LangGraph StateGraph scoped to a single authenticated user execution.

    `llm_factory` can be injected in automated pytest tests to mock the LLM cleanly
    while keeping production code strictly connected to a real LLM API.
    """
    settings = get_settings()
    tools = build_agent_tools(ctx)
    tool_map = {t.name: t for t in tools}
    usage = TokenUsage()
    model_name = settings.effective_ai_model or "configured-model"

    def _get_llm():
        if llm_factory is not None:
            return llm_factory(tools)
        return build_chat_model(tools=tools)

    # 1. Input Validation
    def validate_input(state: AgentGraphState) -> dict[str, Any]:
        text = (state.get("user_input") or "").strip()
        timeline = list(state.get("timeline") or [])
        if not text:
            timeline.append(_timeline_step("Validated input", "failed", "Empty message received."))
            return {
                "error": "Message cannot be empty.",
                "execution_status": "failed",
                "final_message": "Please enter a message before sending.",
                "timeline": timeline,
            }
        if len(text) > 8000:
            timeline.append(
                _timeline_step("Validated input", "failed", "Message exceeded 8000 characters.")
            )
            return {
                "error": "Message exceeds maximum allowed length (8000 characters).",
                "execution_status": "failed",
                "final_message": "Your message is too long. Please shorten it to under 8000 characters.",
                "timeline": timeline,
            }
        timeline.append(_timeline_step("Validated request", "completed", f"Agent: {agent_def.name}"))
        return {"user_input": text, "timeline": timeline}

    # 2. Load Conversation Context
    def load_context(state: AgentGraphState) -> dict[str, Any]:
        timeline = list(state.get("timeline") or [])
        if state.get("error"):
            return {"timeline": timeline}
        conv_id = state["conversation_id"]
        recent = (
            db.query(Message)
            .filter(Message.conversation_id == conv_id, Message.user_id == ctx.user.id)
            .order_by(Message.created_at.desc())
            .limit(12)
            .all()
        )
        recent.reverse()
        lc_history = [
            HumanMessage(content=m.content) if m.role == "user" else AIMessage(content=m.content)
            for m in recent
        ]
        timeline.append(
            _timeline_step(
                "Loaded conversation context",
                "completed",
                f"{len(lc_history)} prior message(s)",
            )
        )
        return {"history_messages": lc_history, "timeline": timeline}

    # 3. Retrieve Relevant Memory
    def retrieve_memory(state: AgentGraphState) -> dict[str, Any]:
        timeline = list(state.get("timeline") or [])
        if state.get("error"):
            return {"timeline": timeline}
        include_memory = bool(
            ((ctx.user.preferences or {}).get("aiPreferences") or {}).get(
                "includeMemoryContext", True
            )
        )
        if not include_memory:
            timeline.append(
                _timeline_step("Memory retrieval skipped", "completed", "Disabled in user preferences.")
            )
            return {
                "memory_context": "Memory context disabled by user preferences.",
                "retrieved_memory_ids": [],
                "timeline": timeline,
            }

        memories = retrieve_relevant_memories(
            db,
            user_id=ctx.user.id,
            query=state["user_input"],
            limit=5,
            token_budget=settings.ai_memory_token_budget,
        )
        formatted = format_memories_for_prompt(memories)
        timeline.append(
            _timeline_step(
                "Retrieved relevant memories",
                "completed",
                f"{len(memories)} memory item(s) within token budget",
            )
        )

        today_iso = utc_now().date().isoformat()
        system_content = (
            f"{agent_def.system_prompt}\n\n"
            f"Current UTC date: {today_iso}\n"
            f"User name: {ctx.user.full_name}\n\n"
            f"Relevant saved user memories:\n"
            f"{wrap_untrusted_content('user_memories', formatted)}"
        )
        lc_messages: list[Any] = [
            SystemMessage(content=system_content),
            *(state.get("history_messages") or []),
            HumanMessage(content=state["user_input"]),
        ]
        return {
            "memory_context": formatted,
            "retrieved_memory_ids": [m.id for m in memories],
            "lc_messages": lc_messages,
            "timeline": timeline,
        }

    # 4. LLM Reasoning
    def llm_reason(state: AgentGraphState) -> dict[str, Any]:
        timeline = list(state.get("timeline") or [])
        if state.get("error"):
            return {"timeline": timeline, "should_continue": False}

        iteration = int(state.get("iterations") or 0) + 1
        max_iter = int(state.get("max_iterations") or settings.ai_max_graph_iterations)
        if iteration > max_iter:
            timeline.append(
                _timeline_step("Loop guard triggered", "failed", f"Reached max {max_iter} iterations.")
            )
            return {
                "iterations": iteration,
                "error": f"Agent exceeded maximum iteration limit ({max_iter}).",
                "execution_status": "failed",
                "final_message": (
                    "I stopped before finishing because this request exceeded the maximum "
                    "allowed reasoning steps. Please break the request into smaller parts."
                ),
                "should_continue": False,
                "timeline": timeline,
            }

        try:
            llm = _get_llm()
            response = llm.invoke(state["lc_messages"])
        except AIConfigurationError as exc:
            timeline.append(_timeline_step("AI provider check failed", "failed", str(exc)))
            return {
                "iterations": iteration,
                "error": str(exc),
                "execution_status": "failed",
                "final_message": str(exc),
                "should_continue": False,
                "timeline": timeline,
            }
        except Exception as exc:
            msg = f"AI provider call failed ({exc.__class__.__name__}): {exc}"
            logger.error("agent.llm_reason error exec=%s: %s", ctx.execution_id, msg)
            timeline.append(_timeline_step("LLM call failed", "failed", exc.__class__.__name__))
            raise AIProviderError(msg) from exc

        in_tok, out_tok = extract_token_usage(response)
        if in_tok or out_tok:
            usage.add(in_tok, out_tok, model_name)

        has_tool_calls = bool(getattr(response, "tool_calls", None))
        timeline.append(
            _timeline_step(
                "LLM reasoning completed",
                "completed",
                f"Iteration {iteration}"
                + (" — selected tool(s)" if has_tool_calls else " — drafting final response"),
            )
        )
        return {
            "lc_messages": [*(state.get("lc_messages") or []), response],
            "iterations": iteration,
            "should_continue": has_tool_calls,
            "token_usage": usage.to_dict(),
            "timeline": timeline,
        }

    # 5 & 6. Tool Selection & Authorized Execution
    def execute_tools(state: AgentGraphState) -> dict[str, Any]:
        timeline = list(state.get("timeline") or [])
        tool_calls_log = list(state.get("tool_calls_log") or [])
        lc_messages = list(state.get("lc_messages") or [])
        last_msg = lc_messages[-1] if lc_messages else None
        requested_calls = list(getattr(last_msg, "tool_calls", None) or [])

        count = int(state.get("tool_calls_count") or 0)
        max_calls = int(state.get("max_tool_calls") or settings.ai_max_tool_calls)

        for call in requested_calls:
            tool_name = str(call.get("name") or "")
            tool_args = call.get("args") or {}
            call_id = str(call.get("id") or f"call_{count}")

            if count >= max_calls:
                error_payload = {
                    "status": "error",
                    "error": f"Maximum tool call limit ({max_calls}) reached for this turn.",
                }
                lc_messages.append(
                    ToolMessage(content=json.dumps(error_payload), tool_call_id=call_id)
                )
                tool_calls_log.append(
                    {
                        "name": tool_name,
                        "args": tool_args,
                        "risk_level": get_tool_risk(tool_name).value,
                        "status": "skipped",
                        "result": error_payload,
                    }
                )
                timeline.append(
                    _timeline_step(
                        f"Skipped {tool_name}",
                        "failed",
                        f"Reached max tool call limit ({max_calls}).",
                    )
                )
                continue

            count += 1
            tool = tool_map.get(tool_name)
            risk_level = get_tool_risk(tool_name).value
            if tool is None:
                error_payload = {
                    "status": "error",
                    "error": f"Tool '{tool_name}' is not available or not permitted for {agent_def.name}.",
                }
                lc_messages.append(
                    ToolMessage(content=json.dumps(error_payload), tool_call_id=call_id)
                )
                tool_calls_log.append(
                    {
                        "name": tool_name,
                        "args": tool_args,
                        "risk_level": risk_level,
                        "status": "denied",
                        "result": error_payload,
                    }
                )
                timeline.append(_timeline_step(f"Denied tool: {tool_name}", "failed", "Not permitted."))
                continue

            try:
                result = tool.invoke(tool_args)
                result_status = result.get("status", "ok") if isinstance(result, dict) else "ok"
            except ValidationError as exc:
                result = {
                    "status": "error",
                    "error": f"Invalid tool arguments: {exc.errors()}",
                }
                result_status = "error"
            except Exception as exc:
                logger.warning("agent.tool_error tool=%s err=%s", tool_name, exc)
                result = {"status": "error", "error": f"Tool execution error: {exc}"}
                result_status = "error"

            lc_messages.append(
                ToolMessage(content=json.dumps(result, default=str), tool_call_id=call_id)
            )
            tool_calls_log.append(
                {
                    "name": tool_name,
                    "args": tool_args,
                    "risk_level": risk_level,
                    "status": result_status,
                    "result": result,
                }
            )
            step_status = (
                "awaiting_approval"
                if result_status == "awaiting_approval"
                else ("failed" if result_status == "error" else "completed")
            )
            detail = (
                "Awaiting your confirmation"
                if result_status == "awaiting_approval"
                else (str(result.get("error", ""))[:120] if result_status == "error" else "Succeeded")
            )
            timeline.append(_timeline_step(f"Executed {tool_name}", step_status, detail))

        return {
            "lc_messages": lc_messages,
            "tool_calls_log": tool_calls_log,
            "tool_calls_count": count,
            "timeline": timeline,
        }

    # 7. Evaluate Tool Result
    def evaluate_result(state: AgentGraphState) -> dict[str, Any]:
        timeline = list(state.get("timeline") or [])
        count = int(state.get("tool_calls_count") or 0)
        max_calls = int(state.get("max_tool_calls") or settings.ai_max_tool_calls)
        has_pending_approval = bool(ctx.approvals_created)

        if has_pending_approval:
            timeline.append(
                _timeline_step(
                    "Approval gate triggered",
                    "awaiting_approval",
                    f"{len(ctx.approvals_created)} action(s) require confirmation",
                )
            )
        if count >= max_calls:
            timeline.append(
                _timeline_step(
                    "Tool budget reached",
                    "completed",
                    "Summarizing results from executed tools",
                )
            )
        return {"should_continue": True, "timeline": timeline}

    # 8. Final Response
    def finalize_response(state: AgentGraphState) -> dict[str, Any]:
        timeline = list(state.get("timeline") or [])
        if state.get("error"):
            return {
                "execution_status": state.get("execution_status") or "failed",
                "final_message": state.get("final_message") or state["error"],
                "token_usage": usage.to_dict(),
                "timeline": timeline,
            }

        lc_messages = state.get("lc_messages") or []
        final_text = ""
        for msg in reversed(lc_messages):
            if isinstance(msg, AIMessage):
                final_text = _extract_text(msg.content).strip()
                if final_text:
                    break

        if not final_text:
            if ctx.approvals_created:
                names = ", ".join(a["target_resource"] for a in ctx.approvals_created)
                final_text = (
                    f"Approval required before proceeding with: {names}. "
                    "Please review and confirm or cancel below."
                )
            else:
                final_text = "I completed the workflow, but the model returned an empty message."

        status = "awaiting_approval" if ctx.approvals_created else "completed"
        timeline.append(_timeline_step("Prepared final response", status))
        return {
            "final_message": final_text,
            "execution_status": status,
            "token_usage": usage.to_dict(),
            "timeline": timeline,
        }

    # 9. Save History Node (marks timeline complete before service persists to DB)
    def save_history(state: AgentGraphState) -> dict[str, Any]:
        timeline = list(state.get("timeline") or [])
        timeline.append(_timeline_step("Saved execution history", "completed"))
        return {"timeline": timeline}

    def route_after_validate(state: AgentGraphState) -> str:
        return "finalize_response" if state.get("error") else "load_context"

    def route_after_llm(state: AgentGraphState) -> str:
        if state.get("error"):
            return "finalize_response"
        return "execute_tools" if state.get("should_continue") else "finalize_response"

    graph = StateGraph(AgentGraphState)
    graph.add_node("validate_input", validate_input)
    graph.add_node("load_context", load_context)
    graph.add_node("retrieve_memory", retrieve_memory)
    graph.add_node("llm_reason", llm_reason)
    graph.add_node("execute_tools", execute_tools)
    graph.add_node("evaluate_result", evaluate_result)
    graph.add_node("finalize_response", finalize_response)
    graph.add_node("save_history", save_history)

    graph.add_edge(START, "validate_input")
    graph.add_conditional_edges(
        "validate_input",
        route_after_validate,
        {"load_context": "load_context", "finalize_response": "finalize_response"},
    )
    graph.add_edge("load_context", "retrieve_memory")
    graph.add_edge("retrieve_memory", "llm_reason")
    graph.add_conditional_edges(
        "llm_reason",
        route_after_llm,
        {"execute_tools": "execute_tools", "finalize_response": "finalize_response"},
    )
    graph.add_edge("execute_tools", "evaluate_result")
    graph.add_edge("evaluate_result", "llm_reason")
    graph.add_edge("finalize_response", "save_history")
    graph.add_edge("save_history", END)

    return graph.compile()
