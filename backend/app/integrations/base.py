"""Base integration descriptor and least-privilege catalog."""

from dataclasses import dataclass


@dataclass(frozen=True)
class IntegrationSpec:
    id: str
    name: str
    description: str
    scopes: tuple[str, ...]
    status: str  # "available" | "planned"


INTEGRATION_CATALOG: list[IntegrationSpec] = [
    IntegrationSpec(
        id="google_calendar",
        name="Google Calendar",
        description="Read events, check availability, and create/update/delete events (delete requires approval).",
        scopes=(
            "https://www.googleapis.com/auth/calendar.readonly",
            "https://www.googleapis.com/auth/calendar.events",
        ),
        status="available",
    ),
    IntegrationSpec(
        id="gmail",
        name="Gmail",
        description="Summarize threads and draft messages with human approval before sending.",
        scopes=("https://www.googleapis.com/auth/gmail.readonly",),
        status="planned",
    ),
    IntegrationSpec(
        id="slack",
        name="Slack",
        description="Receive reminders and post channel updates with approval gating.",
        scopes=("channels:read", "chat:write"),
        status="planned",
    ),
    IntegrationSpec(
        id="github",
        name="GitHub",
        description="Summarize pull requests, issues, and repository activity.",
        scopes=("read:user", "repo:status"),
        status="planned",
    ),
    IntegrationSpec(
        id="notion",
        name="Notion",
        description="Sync knowledge notes and structured research briefs.",
        scopes=("read_content",),
        status="planned",
    ),
]
