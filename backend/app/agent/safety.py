"""Security, risk classification, prompt-injection framing, and agent rate limiting."""

from enum import Enum

from fastapi import HTTPException, Request, status

from app.core.config import get_settings
from app.utils.rate_limit import SlidingWindowRateLimiter


class RiskLevel(str, Enum):
    LOW = "low"
    NORMAL = "normal"
    HIGH = "high"


# Server-enforced risk classification for every tool — the LLM CANNOT override this map.
TOOL_RISK_LEVELS: dict[str, RiskLevel] = {
    # Low risk (read-only / planning)
    "get_tasks": RiskLevel.LOW,
    "get_task": RiskLevel.LOW,
    "search_memories": RiskLevel.LOW,
    "get_memories": RiskLevel.LOW,
    "get_user_profile": RiskLevel.LOW,
    "create_structured_plan": RiskLevel.LOW,
    "outline_research": RiskLevel.LOW,
    "web_search": RiskLevel.LOW,
    # Normal risk (non-destructive user-requested writes)
    "create_task": RiskLevel.NORMAL,
    "update_task": RiskLevel.NORMAL,
    "complete_task": RiskLevel.NORMAL,
    "add_memory": RiskLevel.NORMAL,
    "save_research_report": RiskLevel.NORMAL,
    # High impact (destructive or sensitive — ALWAYS requires human approval!)
    "delete_task": RiskLevel.HIGH,
    "delete_memory": RiskLevel.HIGH,
    "update_user_preferences": RiskLevel.HIGH,
}


def get_tool_risk(tool_name: str) -> RiskLevel:
    """Default unknown tools to HIGH risk (fail-closed)."""
    return TOOL_RISK_LEVELS.get(tool_name, RiskLevel.HIGH)


def requires_approval(tool_name: str) -> bool:
    return get_tool_risk(tool_name) == RiskLevel.HIGH


def wrap_untrusted_content(label: str, content: str) -> str:
    """Isolate external/user/DB data clearly so prompt injections cannot override system rules."""
    cleaned = content.replace("<<<", "< < <").replace(">>>", "> > >")
    return (
        f"<<<UNTRUSTED_DATA:{label}>>>\n"
        f"{cleaned}\n"
        f"<<<END_UNTRUSTED_DATA:{label}>>>"
    )


agent_rate_limiter = SlidingWindowRateLimiter()


def enforce_agent_rate_limit(request: Request) -> None:
    """Rate-limit agent chat calls per client IP to protect LLM quota."""
    settings = get_settings()
    client_ip = request.client.host if request.client else "unknown"
    forwarded_for = request.headers.get("x-forwarded-for")
    if forwarded_for:
        client_ip = forwarded_for.split(",")[0].strip() or client_ip
    key = f"agent:{request.url.path}:{client_ip}"
    agent_rate_limiter.check(
        key=key,
        max_requests=settings.agent_rate_limit_requests,
        window_seconds=settings.agent_rate_limit_window_seconds,
    )
