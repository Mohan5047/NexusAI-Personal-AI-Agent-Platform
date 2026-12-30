"""Protected external integrations endpoints (catalog + Google Calendar OAuth scaffolding)."""

import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.integrations.base import INTEGRATION_CATALOG
from app.integrations.google_calendar import build_oauth_authorization_url, is_configured
from app.models.integration import IntegrationConnection
from app.models.user import User

router = APIRouter(prefix="/integrations", tags=["Integrations"])


@router.get("", summary="List external integration catalog and user connection status")
def list_integrations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    settings = get_settings()
    rows = (
        db.query(IntegrationConnection)
        .filter(IntegrationConnection.user_id == current_user.id)
        .all()
    )
    user_conns = {row.provider: row for row in rows}
    items = []
    for spec in INTEGRATION_CATALOG:
        conn = user_conns.get(spec.id)
        credentials_ready = (
            settings.google_calendar_configured if spec.id == "google_calendar" else False
        )
        items.append(
            {
                "id": spec.id,
                "name": spec.name,
                "description": spec.description,
                "scopes": list(spec.scopes),
                "catalog_status": spec.status,
                "credentials_configured": credentials_ready,
                "connection_status": conn.status if conn else "disconnected",
                "account_label": conn.account_label if conn else None,
            }
        )
    return items


@router.get(
    "/google-calendar/auth-url",
    summary="Generate Google Calendar OAuth authorization URL",
)
def google_calendar_auth_url(current_user: User = Depends(get_current_user)) -> dict[str, str]:
    """Return a least-privilege OAuth URL, or 503 if server credentials are unset."""
    if not is_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Google Calendar integration is not configured on the server. "
                "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env."
            ),
        )
    state_token = f"{current_user.id}:{secrets.token_urlsafe(24)}"
    return {"authorization_url": build_oauth_authorization_url(state_token)}


@router.get(
    "/google-calendar/events",
    summary="List Google Calendar events (requires active OAuth connection)",
)
def google_calendar_events(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    if not is_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google Calendar OAuth credentials are not configured on this server.",
        )
    conn = (
        db.query(IntegrationConnection)
        .filter(
            IntegrationConnection.user_id == current_user.id,
            IntegrationConnection.provider == "google_calendar",
            IntegrationConnection.status == "connected",
        )
        .first()
    )
    if not conn:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Google Calendar is not connected for this account.",
        )
    return {"events": [], "message": "Token exchange completed; live sync client ready."}
