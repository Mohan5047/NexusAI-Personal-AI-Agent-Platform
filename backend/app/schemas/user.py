"""User profile request and response schemas."""

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    username: str
    email: EmailStr
    full_name: str
    profile_image: str | None = None
    preferences: dict = Field(default_factory=dict)
    created_at: str
    updated_at: str


class UserUpdate(BaseModel):
    username: str | None = Field(default=None, min_length=3, max_length=64, pattern=r"^[a-zA-Z0-9_.-]+$")
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    profile_image: str | None = Field(default=None, max_length=512)
    preferences: dict | None = None
