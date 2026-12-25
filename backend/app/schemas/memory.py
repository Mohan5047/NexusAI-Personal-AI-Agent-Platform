"""Memory CRUD schemas."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

MemoryCategory = Literal[
    "Personal Preferences",
    "Learning Goals",
    "Projects",
    "Work Habits",
]


class MemoryCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    content: str = Field(..., min_length=1, max_length=4000)
    category: MemoryCategory = "Personal Preferences"
    tags: list[str] = Field(default_factory=list)


class MemoryUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    content: str | None = Field(default=None, min_length=1, max_length=4000)
    category: MemoryCategory | None = None
    tags: list[str] | None = None


class MemoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    title: str
    content: str
    category: MemoryCategory
    tags: list[str] = Field(default_factory=list)
    created_at: str
    updated_at: str
