"""Google Calendar OAuth helper (least-privilege, server-side tokens only).

Never simulates external calendar mutations — raises explicit configuration errors when
GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are unset.
"""

from urllib.parse import urlencode

from app.core.config import get_settings

GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth"
CALENDAR_SCOPES = (
    "https://www.googleapis.com/auth/calendar.readonly",
    "https://www.googleapis.com/auth/calendar.events",
)


def is_configured() -> bool:
    return get_settings().google_calendar_configured


def build_oauth_authorization_url(state_token: str) -> str:
    """Build a least-privilege Google OAuth2 authorization URL."""
    settings = get_settings()
    if not settings.google_calendar_configured:
        raise RuntimeError(
            "Google Calendar OAuth is not configured. Set GOOGLE_CLIENT_ID, "
            "GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI in backend/.env."
        )
    params = {
        "client_id": settings.google_client_id.strip(),
        "redirect_uri": settings.google_redirect_uri.strip(),
        "response_type": "code",
        "scope": " ".join(CALENDAR_SCOPES),
        "access_type": "offline",
        "prompt": "consent",
        "state": state_token,
    }
    return f"{GOOGLE_AUTH_ENDPOINT}?{urlencode(params)}"
