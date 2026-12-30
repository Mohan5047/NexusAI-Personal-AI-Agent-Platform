"""Relevance-scored, token-budget-capped memory retrieval scoped to one user."""

import re

from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.ai_config import estimate_tokens
from app.database.base import utc_now
from app.models.memory import Memory

STOP_WORDS = {
    "the", "and", "for", "with", "that", "this", "from", "have", "what", "about",
    "help", "make", "give", "show", "tell", "need", "want", "please", "into", "your",
    "plan", "create", "build", "some", "more", "like", "just", "over", "than", "then",
}


def _extract_keywords(text: str) -> set[str]:
    tokens = re.findall(r"[a-zA-Z0-9_+-]{3,}", text.lower())
    return {tok for tok in tokens if tok not in STOP_WORDS}


def retrieve_relevant_memories(
    db: Session,
    *,
    user_id: str,
    query: str,
    category: str | None = None,
    limit: int = 5,
    token_budget: int = 800,
) -> list[Memory]:
    """Retrieve only the most relevant user memories within a strict token budget."""
    now = utc_now()
    q = (
        db.query(Memory)
        .filter(
            Memory.user_id == user_id,
            or_(Memory.expires_at.is_(None), Memory.expires_at > now),
        )
    )
    if category:
        q = q.filter(Memory.category == category)
    all_memories = q.order_by(Memory.updated_at.desc()).limit(60).all()

    if not all_memories:
        return []

    keywords = _extract_keywords(query)
    lower_query = query.lower()

    # Boost planning/study queries toward Preferences, Learning Goals, and Work Habits
    category_boost: dict[str, int] = {}
    if any(w in lower_query for w in ("study", "learn", "schedule", "roadmap", "interview")):
        category_boost["Learning Goals"] = 3
        category_boost["Work Habits"] = 2
        category_boost["Personal Preferences"] = 2
    elif any(w in lower_query for w in ("prefer", "style", "tone", "format")):
        category_boost["Personal Preferences"] = 3
    elif any(w in lower_query for w in ("project", "nexusai", "architecture", "repo")):
        category_boost["Projects"] = 3

    scored: list[tuple[int, int, Memory]] = []
    for idx, mem in enumerate(all_memories):
        haystack = f"{mem.title} {mem.content} {' '.join(mem.tags or [])}".lower()
        score = category_boost.get(mem.category, 0)
        for kw in keywords:
            if kw in mem.title.lower():
                score += 4
            elif kw in haystack:
                score += 2
        # Always include memories when explicitly filtered by category or matching keywords
        if score > 0 or category:
            scored.append((score, -idx, mem))

    scored.sort(key=lambda item: (item[0], item[1]), reverse=True)

    selected: list[Memory] = []
    used_tokens = 0
    for _score, _neg_idx, mem in scored[: max(1, limit * 2)]:
        entry_text = f"[{mem.category}] {mem.title}: {mem.content}"
        entry_tokens = estimate_tokens(entry_text)
        if used_tokens + entry_tokens > token_budget:
            continue
        selected.append(mem)
        used_tokens += entry_tokens
        if len(selected) >= limit:
            break

    return selected


def format_memories_for_prompt(memories: list[Memory]) -> str:
    """Format selected memories cleanly for LLM context."""
    if not memories:
        return "No relevant saved memories matched this request."
    lines = []
    for mem in memories:
        tags = f" (tags: {', '.join(mem.tags)})" if mem.tags else ""
        lines.append(f"- [{mem.category}] {mem.title}: {mem.content}{tags}")
    return "\n".join(lines)
