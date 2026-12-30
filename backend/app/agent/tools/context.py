"""Runtime context passed to every NexusAI agent tool (never exposes DB/user switching to LLM)."""

from dataclasses import dataclass, field
from datetime import timedelta

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.base import utc_now
from app.models.approval import PendingApproval
from app.models.user import User
from app.utils.id import generate_id


@dataclass
class ToolRuntimeContext:
    db: Session
    user: User
    execution_id: str
    conversation_id: str | None
    allowed_tools: set[str]
    actions: list[dict] = field(default_factory=list)
    approvals_created: list[dict] = field(default_factory=list)

    def ensure_allowed(self, tool_name: str) -> str | None:
        if tool_name not in self.allowed_tools:
            return f"Permission denied: tool '{tool_name}' is not enabled for this agent."
        return None

    def record_action(self, action_type: str, summary: str, resource_id: str | None = None) -> None:
        self.actions.append(
            {
                "type": action_type,
                "summary": summary,
                "resource_id": resource_id,
                "timestamp": utc_now().isoformat(),
            }
        )

    def queue_approval(
        self,
        *,
        action_name: str,
        target_resource: str,
        target_id: str | None,
        details: dict,
        reason: str,
    ) -> dict:
        """Persist a pending high-impact approval record enforced strictly server-side."""
        settings = get_settings()
        now = utc_now()
        approval = PendingApproval(
            id=generate_id("apr"),
            execution_id=self.execution_id,
            user_id=self.user.id,
            conversation_id=self.conversation_id,
            action_name=action_name,
            risk_level="high",
            target_resource=target_resource,
            target_id=target_id,
            details=details,
            reason=reason,
            status="pending",
            created_at=now,
            expires_at=now + timedelta(minutes=settings.approval_expire_minutes),
        )
        self.db.add(approval)
        self.db.commit()
        self.db.refresh(approval)

        payload = {
            "approval_id": approval.id,
            "action_name": approval.action_name,
            "risk_level": approval.risk_level,
            "target_resource": approval.target_resource,
            "target_id": approval.target_id,
            "details": approval.details,
            "reason": approval.reason,
            "status": approval.status,
        }
        self.approvals_created.append(payload)
        return payload
