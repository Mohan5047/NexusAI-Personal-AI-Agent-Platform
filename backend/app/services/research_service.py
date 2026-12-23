"""Backend research synthesis service (simulated by default)."""

import re
from datetime import date

from app.services.activity import generate_id


def _slugify(value: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return cleaned[:40] or "topic"


def synthesize_research_report(topic: str) -> dict:
    """Build a structured simulated research report ready for database persistence."""
    normalized = topic.strip()
    slug = _slugify(normalized)
    today_iso = date.today().isoformat()

    return {
        "topic": normalized,
        "summary": (
            f"Backend-generated simulated brief for \"{normalized}\". Recommended practice focuses "
            "on defining explicit evaluation metrics early, validating vertical slices before scaling "
            "automation, and maintaining auditable activity logs. Live retrieval and citation checks "
            "can be plugged into this service without changing the API contract."
        ),
        "key_findings": [
            f"Structured workflows around \"{normalized}\" reduce ambiguity and improve repeatability.",
            "Clean boundaries between data retrieval, planning, and execution simplify debugging.",
            "Incremental validation with automated tests prevents integration regressions.",
            "Transparent activity logging strengthens user trust in AI-assisted platforms.",
        ],
        "recommendations": [
            f"Define 3 measurable success criteria for your \"{normalized}\" milestone.",
            "Persist architectural decisions and assumptions inside NexusAI Memory.",
            "Convert the next action items into prioritized tasks inside My Tasks.",
        ],
        "sources": [
            {
                "id": generate_id("src"),
                "title": f"Practical Architecture Guide: {normalized} (Mock Source)",
                "domain": "docs.example.dev",
                "url": f"https://docs.example.dev/guides/{slug}",
                "snippet": "Simulated guide covering core concepts, tradeoffs, and implementation checklists.",
                "publishedDate": today_iso,
            },
            {
                "id": generate_id("src"),
                "title": f"Applied Case Study on {normalized} (Mock Source)",
                "domain": "engineering.example.com",
                "url": f"https://engineering.example.com/cases/{slug}",
                "snippet": "Simulated engineering retrospective covering rollout lessons and maintenance.",
                "publishedDate": today_iso,
            },
            {
                "id": generate_id("src"),
                "title": "Evaluation Rubric & Best Practices (Mock Source)",
                "domain": "research.example.org",
                "url": f"https://research.example.org/evals/{slug}",
                "snippet": "Simulated benchmark framework for quality, latency, reliability, and cost.",
                "publishedDate": today_iso,
            },
        ],
    }
