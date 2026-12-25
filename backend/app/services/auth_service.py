"""Authentication business logic: Argon2id registration, login, and JWT issuance."""

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    hash_password,
    needs_rehash,
    verify_password,
)
from app.database.base import utc_now
from app.models.user import User, default_user_preferences
from app.schemas.auth import LoginRequest, RegisterRequest
from app.services.activity_service import log_user_activity
from app.utils.id import generate_id


def register_user(db: Session, payload: RegisterRequest) -> tuple[User, str, int]:
    """Create a new user account with Argon2id hashed password and return JWT."""
    email_normalized = payload.email.strip().lower()
    username_normalized = payload.username.strip().lower()

    existing_email = (
        db.query(User).filter(func.lower(User.email) == email_normalized).first()
    )
    if existing_email:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    existing_username = (
        db.query(User).filter(func.lower(User.username) == username_normalized).first()
    )
    if existing_username:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This username is already taken.",
        )

    now = utc_now()
    user = User(
        id=generate_id("usr"),
        username=username_normalized,
        email=email_normalized,
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        profile_image=None,
        preferences=default_user_preferences(),
        created_at=now,
        updated_at=now,
    )
    db.add(user)
    log_user_activity(
        db,
        user_id=user.id,
        activity_type="agent_activity",
        description=f"Created NexusAI account (@{user.username}).",
        metadata={"route": "/settings", "title": "Account Created"},
    )
    db.commit()
    db.refresh(user)

    token, expires_in = create_access_token(subject=user.id)
    return user, token, expires_in


def authenticate_user(db: Session, payload: LoginRequest) -> tuple[User, str, int]:
    """Verify credentials using Argon2id and return (user, access_token, expires_in)."""
    email_normalized = payload.email.strip().lower()
    user = db.query(User).filter(func.lower(User.email) == email_normalized).first()

    # Constant generic error prevents account enumeration
    invalid_exc = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid email or password.",
    )
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise invalid_exc

    if needs_rehash(user.hashed_password):
        user.hashed_password = hash_password(payload.password)
        user.updated_at = utc_now()
        db.commit()
        db.refresh(user)

    token, expires_in = create_access_token(subject=user.id)
    return user, token, expires_in
