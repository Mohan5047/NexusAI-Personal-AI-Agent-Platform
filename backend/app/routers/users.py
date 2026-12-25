"""Authenticated user profile endpoints."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database.base import utc_now
from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.routers.serializers import serialize_user
from app.schemas.user import UserOut, UserUpdate

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=UserOut, summary="View current user profile")
def get_my_profile(current_user: User = Depends(get_current_user)) -> UserOut:
    """Return the authenticated user's profile and preferences."""
    return serialize_user(current_user)


@router.put("/me", response_model=UserOut, summary="Update current user profile")
def update_my_profile(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    """Update username, full name, profile image, or preferences for the authenticated user."""
    updates = payload.model_dump(exclude_unset=True)

    if "username" in updates and updates["username"] is not None:
        new_username = updates["username"].strip().lower()
        if new_username != current_user.username:
            conflict = (
                db.query(User)
                .filter(func.lower(User.username) == new_username, User.id != current_user.id)
                .first()
            )
            if conflict:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="This username is already taken.",
                )
            current_user.username = new_username

    if "full_name" in updates and updates["full_name"] is not None:
        current_user.full_name = updates["full_name"].strip()

    if "profile_image" in updates:
        current_user.profile_image = updates["profile_image"]

    if "preferences" in updates and updates["preferences"] is not None:
        merged = dict(current_user.preferences or {})
        merged.update(updates["preferences"])
        current_user.preferences = merged

    current_user.updated_at = utc_now()
    db.commit()
    db.refresh(current_user)
    return serialize_user(current_user)
