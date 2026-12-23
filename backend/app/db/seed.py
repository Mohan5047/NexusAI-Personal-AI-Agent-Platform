"""Initial seed dataset matching the NexusAI Phase 1 frontend mock state."""

from datetime import date, datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.models import (
    ActivityEventModel,
    ConversationModel,
    MemoryItemModel,
    MessageModel,
    ResearchReportModel,
    SettingsModel,
    TaskModel,
)


DEMO_AGENTS: list[dict] = [
    {
        "id": "agent-personal",
        "name": "Personal Assistant",
        "slug": "personal-assistant",
        "role": "Daily Planning & Coordination",
        "description": (
            "Helps organize your schedule, draft crisp emails, prioritize competing commitments, "
            "and turn loose notes into actionable checklists."
        ),
        "status": "ready",
        "iconName": "sparkles",
        "capabilities": [
            "Daily agenda planning",
            "Task prioritization",
            "Meeting summary drafts",
            "Email & memo writing",
        ],
        "samplePrompts": [
            "Plan my day around two deep-work blocks and a sprint review",
            "Help me prioritize my pending high-impact tasks",
        ],
        "isDemo": True,
        "accentColor": "text-indigo-600 dark:text-indigo-400",
        "accentBg": "bg-indigo-50 dark:bg-indigo-500/15",
    },
    {
        "id": "agent-research",
        "name": "Research Agent",
        "slug": "research-agent",
        "role": "Synthesis & Briefings",
        "description": (
            "Structures deep-dive literature notes, compares frameworks or market approaches, "
            "and organizes key findings with source placeholders."
        ),
        "status": "ready",
        "iconName": "search",
        "capabilities": [
            "Topic breakdown & briefs",
            "Comparison matrices",
            "Source organization",
            "Executive summaries",
        ],
        "samplePrompts": [
            "Compare LangGraph vs CrewAI for multi-step agent orchestration",
            "Outline a research brief on retrieval-augmented generation evaluation",
        ],
        "isDemo": True,
        "accentColor": "text-sky-600 dark:text-sky-400",
        "accentBg": "bg-sky-50 dark:bg-sky-500/15",
    },
    {
        "id": "agent-coding",
        "name": "Coding Assistant",
        "slug": "coding-assistant",
        "role": "Architecture & Debugging",
        "description": (
            "Assists with TypeScript, Python FastAPI patterns, refactoring checklists, code reviews, "
            "and API contract design for full-stack work."
        ),
        "status": "ready",
        "iconName": "code",
        "capabilities": [
            "API schema design",
            "Refactoring guidance",
            "TypeScript & React tips",
            "Debugging checklists",
        ],
        "samplePrompts": [
            "Design a clean FastAPI router layout for NexusAI Phase 2",
            "Break down a PostgreSQL schema for persistent agent memory",
        ],
        "isDemo": True,
        "accentColor": "text-emerald-600 dark:text-emerald-400",
        "accentBg": "bg-emerald-50 dark:bg-emerald-500/15",
    },
    {
        "id": "agent-study",
        "name": "Study Planner",
        "slug": "study-planner",
        "role": "Structured Learning Paths",
        "description": (
            "Builds progressive learning roadmaps, spaced-repetition schedules, concept explanations, "
            "and weekly practice milestones."
        ),
        "status": "preview",
        "iconName": "book",
        "capabilities": [
            "Weekly study roadmaps",
            "Concept breakdowns",
            "Practice milestone planning",
            "Revision checklists",
        ],
        "samplePrompts": [
            "Help me learn LangGraph and tool calling over 4 weeks",
            "Create a focused weekend review plan for system design fundamentals",
        ],
        "isDemo": True,
        "accentColor": "text-amber-600 dark:text-amber-400",
        "accentBg": "bg-amber-50 dark:bg-amber-500/15",
    },
    {
        "id": "agent-productivity",
        "name": "Productivity Agent",
        "slug": "productivity-agent",
        "role": "Workflows & Focus Systems",
        "description": (
            "Turns ambitious multi-week goals into repeatable routines, identifies bottlenecks, "
            "and helps maintain sustainable weekly reviews."
        ),
        "status": "preview",
        "iconName": "zap",
        "capabilities": [
            "Project decomposition",
            "Weekly review templates",
            "Habit & routine design",
            "Focus block scheduling",
        ],
        "samplePrompts": [
            "Break a complex AI SaaS MVP launch into smaller weekly steps",
            "Design a Friday afternoon weekly review workflow",
        ],
        "isDemo": True,
        "accentColor": "text-violet-600 dark:text-violet-400",
        "accentBg": "bg-violet-50 dark:bg-violet-500/15",
    },
]


DEFAULT_SETTINGS = {
    "profile": {
        "name": "Mohan Kumar",
        "email": "mohan@nexusai.demo",
        "role": "Full-Stack Developer",
        "initials": "MK",
        "timezone": "Asia/Kolkata (IST)",
    },
    "theme": "light",
    "notifications": {
        "taskReminders": True,
        "dailyBriefing": True,
        "researchComplete": True,
        "productUpdates": False,
    },
    "aiPreferences": {
        "defaultAgentId": "agent-personal",
        "responseStyle": "balanced",
        "includeMemoryContext": True,
        "showTimestamps": True,
    },
}


def _hours_ago(hours: float) -> datetime:
    return datetime.now(timezone.utc) - timedelta(hours=hours)


def _date_offset(days: int) -> str:
    return (date.today() + timedelta(days=days)).isoformat()


def seed_database(db: Session, *, force: bool = False) -> None:
    """Populate database with demo records when empty (or after reset)."""
    if force:
        db.query(MessageModel).delete()
        db.query(ConversationModel).delete()
        db.query(TaskModel).delete()
        db.query(ResearchReportModel).delete()
        db.query(MemoryItemModel).delete()
        db.query(ActivityEventModel).delete()
        db.query(SettingsModel).delete()
        db.commit()

    has_settings = db.query(SettingsModel).filter_by(id="default").first()
    if has_settings:
        return

    db.add(
        SettingsModel(
            id="default",
            profile=DEFAULT_SETTINGS["profile"],
            theme=DEFAULT_SETTINGS["theme"],
            notifications=DEFAULT_SETTINGS["notifications"],
            ai_preferences=DEFAULT_SETTINGS["aiPreferences"],
        )
    )

    tasks = [
        TaskModel(
            id="task-1",
            title="Finalize Phase 1 UI design tokens",
            description="Audit spacing, border contrast, and dark mode color variables across dashboard cards and modals.",
            priority="high",
            status="completed",
            due_date=_date_offset(-1),
            tags=["design", "ui"],
            created_at=_hours_ago(96),
            updated_at=_hours_ago(6),
        ),
        TaskModel(
            id="task-2",
            title="Connect frontend services to FastAPI backend",
            description="Toggle VITE_USE_MOCK_SERVICES=false and verify tasks, chat, memory, and research endpoints.",
            priority="high",
            status="in_progress",
            due_date=_date_offset(1),
            tags=["backend", "integration"],
            created_at=_hours_ago(72),
            updated_at=_hours_ago(2),
        ),
        TaskModel(
            id="task-3",
            title="Review LangGraph state persistence patterns",
            description="Compare PostgreSQL checkpointer storage vs Redis for multi-step personal agent workflows.",
            priority="medium",
            status="pending",
            due_date=_date_offset(2),
            tags=["ai", "research"],
            created_at=_hours_ago(48),
            updated_at=_hours_ago(24),
        ),
        TaskModel(
            id="task-4",
            title="Add Alembic migrations for PostgreSQL",
            description="Create baseline revision from SQLAlchemy models before production deployment.",
            priority="medium",
            status="pending",
            due_date=_date_offset(4),
            tags=["database", "postgres"],
            created_at=_hours_ago(30),
            updated_at=_hours_ago(30),
        ),
        TaskModel(
            id="task-5",
            title="Prepare weekly product sprint demo",
            description="Walk through the responsive NexusAI frontend paired with the live FastAPI backend.",
            priority="high",
            status="in_progress",
            due_date=_date_offset(3),
            tags=["demo", "product"],
            created_at=_hours_ago(20),
            updated_at=_hours_ago(3),
        ),
    ]
    db.add_all(tasks)

    conv1 = ConversationModel(
        id="conv-1",
        title="NexusAI Phase 2 Architecture Roadmap",
        agent_id="agent-coding",
        created_at=_hours_ago(20),
        updated_at=_hours_ago(2),
    )
    conv1.messages = [
        MessageModel(
            id="msg-101",
            role="user",
            content="Create a practical project roadmap for moving NexusAI from Phase 1 frontend into Phase 2 with FastAPI and PostgreSQL.",
            timestamp=_hours_ago(20),
        ),
        MessageModel(
            id="msg-102",
            role="assistant",
            agent_id="agent-coding",
            content=(
                "Phase 2 backend is now scaffolded with FastAPI, SQLAlchemy 2.0, and Pydantic v2:\n\n"
                "1. **API Layer:** REST routes under `/api/v1` matching `src/types/index.ts`.\n"
                "2. **Database:** SQLite default for instant local dev, PostgreSQL via `DATABASE_URL`.\n"
                "3. **Next Step:** Add server-side LLM streaming and Alembic migrations."
            ),
            timestamp=_hours_ago(19.9),
        ),
    ]

    conv2 = ConversationModel(
        id="conv-2",
        title="Focused Daily Plan",
        agent_id="agent-personal",
        created_at=_hours_ago(29),
        updated_at=_hours_ago(28),
    )
    conv2.messages = [
        MessageModel(
            id="msg-201",
            role="user",
            content="Plan my day around finishing API documentation and reviewing pull requests.",
            timestamp=_hours_ago(29),
        ),
        MessageModel(
            id="msg-202",
            role="assistant",
            agent_id="agent-personal",
            content=(
                "Here is a balanced schedule (**Simulated Response**):\n\n"
                "- **09:00 – 11:30** — Deep work: Test FastAPI endpoints and Swagger docs.\n"
                "- **11:30 – 12:00** — Batch PR reviews.\n"
                "- **13:30 – 15:00** — Integrate frontend service layer.\n"
                "- **16:00 – 16:30** — Log takeaways in Memory and update task statuses."
            ),
            timestamp=_hours_ago(28.9),
        ),
    ]
    db.add_all([conv1, conv2])

    reports = [
        ResearchReportModel(
            id="res-1",
            topic="Multi-Agent Workflow Orchestration with LangGraph",
            summary=(
                "Stateful graph-based orchestration offers stronger predictability, checkpoint recovery, "
                "and human-in-the-loop controls than unstructured agent loops."
            ),
            key_findings=[
                "Typed shared state makes intermediate plans easy to inspect.",
                "Persistent checkpointers allow long-running sessions to resume cleanly.",
                "Explicit confirmation gates build trust before autonomous actions.",
            ],
            recommendations=[
                "Start with a supervisor graph routing between Personal Assistant and Research Agent.",
                "Log every node transition to the Activity History table.",
            ],
            sources=[
                {
                    "id": "src-101",
                    "title": "Stateful Multi-Actor Applications with Graph Orchestration (Mock Source)",
                    "domain": "docs.example.dev",
                    "url": "https://docs.example.dev/agent-graphs",
                    "snippet": "Overview of cyclic graphs, conditional edges, and checkpoint persistence.",
                    "publishedDate": "2026-10-14",
                },
                {
                    "id": "src-102",
                    "title": "Evaluating Reliability in Personal AI Agents (Mock Source)",
                    "domain": "research.example.org",
                    "url": "https://research.example.org/agent-reliability",
                    "snippet": "Structured task decomposition cuts tool invocation errors by over 30%.",
                    "publishedDate": "2026-09-28",
                },
            ],
            saved=True,
            is_simulated=True,
            created_at=_hours_ago(26),
        ),
        ResearchReportModel(
            id="res-2",
            topic="Local-First Vector Search & Personal Memory Systems",
            summary=(
                "For personal knowledge bases under 100k documents, PostgreSQL with pgvector balances "
                "operational simplicity with strong metadata filtering."
            ),
            key_findings=[
                "Hybrid BM25 + vector search yields stronger recall for exact acronyms.",
                "Category filtering prevents stale preferences from leaking into prompts.",
            ],
            recommendations=[
                "Keep PostgreSQL as the single source of truth.",
                "Expose user-editable memory records matching the Memory page UI.",
            ],
            sources=[
                {
                    "id": "src-201",
                    "title": "Hybrid Retrieval Benchmarks for Personal Notes (Mock Source)",
                    "domain": "engineering.example.com",
                    "url": "https://engineering.example.com/hybrid-search",
                    "snippet": "Benchmarks comparing pure semantic search and reciprocal rank fusion.",
                    "publishedDate": "2026-08-19",
                }
            ],
            saved=False,
            is_simulated=True,
            created_at=_hours_ago(78),
        ),
    ]
    db.add_all(reports)

    memories = [
        MemoryItemModel(
            id="mem-1",
            title="Concise Technical Summaries",
            content="Prefer bullet-point action items first, followed by brief architecture tradeoffs.",
            category="Personal Preferences",
            tags=["communication", "style"],
            created_at=_hours_ago(240),
            updated_at=_hours_ago(96),
        ),
        MemoryItemModel(
            id="mem-2",
            title="Master LangGraph & Tool Calling",
            content="Focus Q1 learning on stateful agent graphs, structured JSON outputs, and evaluation suites.",
            category="Learning Goals",
            tags=["ai", "langgraph", "python"],
            created_at=_hours_ago(216),
            updated_at=_hours_ago(48),
        ),
        MemoryItemModel(
            id="mem-3",
            title="NexusAI Platform Architecture",
            content="Phase 1 uses React/TypeScript/Vite/Tailwind; Phase 2 connects FastAPI + SQLAlchemy (SQLite/PostgreSQL).",
            category="Projects",
            tags=["nexusai", "roadmap", "stack"],
            created_at=_hours_ago(168),
            updated_at=_hours_ago(8),
        ),
        MemoryItemModel(
            id="mem-4",
            title="Morning Deep Work Blocks",
            content="Protect 9:00 AM to 11:30 AM for coding and system design; batch meetings after lunch.",
            category="Work Habits",
            tags=["schedule", "focus"],
            created_at=_hours_ago(320),
            updated_at=_hours_ago(120),
        ),
    ]
    db.add_all(memories)

    activities = [
        ActivityEventModel(
            id="act-1",
            type="task_completed",
            title="Finalized Phase 1 UI design tokens",
            description="Marked design token audit as completed across light and dark themes.",
            route="/tasks",
            timestamp=_hours_ago(6),
        ),
        ActivityEventModel(
            id="act-2",
            type="conversation",
            title="Continued chat with Coding Assistant",
            description="Reviewed Phase 2 FastAPI + SQLAlchemy roadmap.",
            route="/assistant",
            timestamp=_hours_ago(2),
        ),
        ActivityEventModel(
            id="act-3",
            type="research_session",
            title="Generated simulated research brief",
            description="Multi-Agent Workflow Orchestration with LangGraph (saved).",
            route="/research",
            timestamp=_hours_ago(26),
        ),
        ActivityEventModel(
            id="act-4",
            type="agent_activity",
            title="Initialized NexusAI backend database",
            description="Seeded demo tasks, conversations, memories, and research reports.",
            route="/agents",
            timestamp=_hours_ago(1),
        ),
    ]
    db.add_all(activities)
    db.commit()
