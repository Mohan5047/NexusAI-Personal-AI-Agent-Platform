"""Authentication endpoints: register, login, logout, and current session."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.routers.serializers import serialize_user
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse
from app.schemas.user import UserOut
from app.services.auth_service import authenticate_user, register_user
from app.utils.rate_limit import enforce_auth_rate_limit

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user account",
    dependencies=[Depends(enforce_auth_rate_limit)],
)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> TokenResponse:
    """Create a user account with Argon2id password hashing and issue a signed JWT."""
    user, token, expires_in = register_user(db, payload)
    return TokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=serialize_user(user),
    )


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Authenticate and receive a JWT access token",
    dependencies=[Depends(enforce_auth_rate_limit)],
)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    """Verify email and password against Argon2id hash and return a signed JWT."""
    user, token, expires_in = authenticate_user(db, payload)
    return TokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=serialize_user(user),
    )


@router.post(
    "/logout",
    summary="Log out current user session",
)
def logout(_current_user: User = Depends(get_current_user)) -> dict[str, str]:
    """Acknowledge logout; clients discard the JWT bearer token."""
    return {"message": "Successfully logged out."}


@router.get(
    "/me",
    response_model=UserOut,
    summary="Get authenticated user from JWT",
)
def auth_me(current_user: User = Depends(get_current_user)) -> UserOut:
    """Validate bearer JWT and return the currently authenticated user profile."""
    return serialize_user(current_user)
