"""Central Multi-Agent Orchestrator with bounded delegation and smart single-agent routing.

Simple requests route directly to the single best specialist agent to avoid unnecessary
latency and token cost. Complex requests explicitly declare a bounded delegation plan.
"""

from dataclasses import dataclass, field

from app.agent.registry import AGENT_REGISTRY, AgentDefinition, get_agent_definition

ROUTING_KEYWORDS: list[tuple[str, tuple[str, ...]]] = [
    (
        "agent-research",
        ("research", "compare", "sources", "citations", "literature", "web search", "brief on"),
    ),
    (
        "agent-coding",
        ("debug", "code", "bug", "refactor", "typescript", "python", "fastapi", "sql", "api", "docker", "error trace"),
    ),
    (
        "agent-study",
        ("study", "learn", "exam", "interview prep", "roadmap to master", "syllabus", "quiz"),
    ),
    (
        "agent-productivity",
        ("weekly review", "focus block", "deep work", "habit", "routine", "bottleneck", "prioritize my week"),
    ),
]


@dataclass
class OrchestrationDecision:
    primary_agent: AgentDefinition
    mode: str  # "single" | "delegated"
    reason: str
    delegation_steps: list[str] = field(default_factory=list)
    max_depth: int = 1


def select_agent_for_request(
    message: str,
    *,
    requested_agent_id: str | None = None,
    max_depth: int = 2,
) -> OrchestrationDecision:
    """Choose the best agent for a user request without unnecessary multi-agent overhead."""
    if requested_agent_id and requested_agent_id in AGENT_REGISTRY:
        agent = get_agent_definition(requested_agent_id)
        return OrchestrationDecision(
            primary_agent=agent,
            mode="single",
            reason=f"Explicitly selected {agent.name}.",
            delegation_steps=[f"Route directly to {agent.name}"],
            max_depth=max(1, min(max_depth, 3)),
        )

    lower = message.lower()
    scores: dict[str, int] = {agent_id: 0 for agent_id in AGENT_REGISTRY}
    for agent_id, keywords in ROUTING_KEYWORDS:
        for kw in keywords:
            if kw in lower:
                scores[agent_id] += 1

    ranked = sorted(scores.items(), key=lambda pair: pair[1], reverse=True)
    top_id, top_score = ranked[0]
    second_id, second_score = ranked[1] if len(ranked) > 1 else ("agent-personal", 0)

    if top_score == 0:
        primary = get_agent_definition("agent-personal")
        return OrchestrationDecision(
            primary_agent=primary,
            mode="single",
            reason="Defaulted to Personal Assistant for general request.",
            delegation_steps=[f"Handle directly with {primary.name}"],
            max_depth=1,
        )

    primary = get_agent_definition(top_id)
    if second_score >= 1 and max_depth >= 2 and top_id != second_id:
        secondary = get_agent_definition(second_id)
        return OrchestrationDecision(
            primary_agent=primary,
            mode="delegated",
            reason=f"Primary domain matches {primary.name}; secondary context aligns with {secondary.name}.",
            delegation_steps=[
                f"Plan with {primary.name}",
                f"Cross-check context using {secondary.name} capabilities (depth 1/{max_depth})",
                "Evaluate result and synthesize final answer",
            ],
            max_depth=min(max_depth, 2),
        )

    return OrchestrationDecision(
        primary_agent=primary,
        mode="single",
        reason=f"Matched {primary.name} directly (single-agent path avoids extra overhead).",
        delegation_steps=[f"Handle directly with {primary.name}"],
        max_depth=1,
    )
