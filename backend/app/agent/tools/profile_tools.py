"""Profile inspection and approval-gated settings update tools."""

from typing import Literal

from langchain_core.tools import StructuredTool
from pydantic import BaseModel, Field

from app.agent.tools.context import ToolRuntimeContext


class UpdatePreferencesInput(BaseModel):
    theme: Literal["light", "dark"] | None = None
    timezone: str | None = Field(default=None, max_length=64)
    role: str | None = Field(default=None, max_length=120)
    reason: str = Field(default="User requested updating account preferences.")


def build_profile_tools(ctx: ToolRuntimeContext) -> list[StructuredTool]:
    def get_user_profile() -> dict:
        if err := ctx.ensure_allowed("get_user_profile"):
            return {"status": "error", "error": err}
        prefs = ctx.user.preferences or {}
        return {
            "status": "ok",
            "profile": {
                "username": ctx.user.username,
                "full_name": ctx.user.full_name,
                "role": prefs.get("role", "Member"),
                "timezone": prefs.get("timezone", "UTC"),
                "theme": prefs.get("theme", "light"),
            },
        }

    def update_user_preferences(
        theme: Literal["light", "dark"] | None = None,
        timezone: str | None = None,
        role: str | None = None,
        reason: str = "User requested updating account preferences.",
    ) -> dict:
        """HIGH IMPACT: Setting modifications require explicit human approval."""
        if err := ctx.ensure_allowed("update_user_preferences"):
            return {"status": "error", "error": err}
        changes = {k: v for k, v in {"theme": theme, "timezone": timezone, "role": role}.items() if v is not None}
        if not changes:
            return {"status": "error", "error": "No preference changes were provided."}

        approval = ctx.queue_approval(
            action_name="update_user_preferences",
            target_resource="Account Settings & Preferences",
            target_id=ctx.user.id,
            details={"changes": changes},
            reason=reason,
        )
        return {
            "status": "awaiting_approval",
            "message": "Modifying your account preferences requires explicit confirmation.",
            "approval": approval,
        }

    tools = [
        StructuredTool.from_function(
            func=get_user_profile,
            name="get_user_profile",
            description="Read the authenticated user's profile (name, role, timezone, theme).",
        ),
        StructuredTool.from_function(
            func=update_user_preferences,
            name="update_user_preferences",
            description="Propose changes to user settings (theme, timezone, role). Requires user approval.",
            args_schema=UpdatePreferencesInput,
        ),
    ]
    return [t for t in tools if t.name in ctx.allowed_tools]
