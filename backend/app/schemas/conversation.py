"""Conversation request and response schemas."""

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.message import MessageOut


class ConversationCreate(BaseModel):
    title: str = Field(default="New conversation", min_length=1, max_length=200)
    agent_id: str = Field(default="agent-personal", max_length=64)


class ConversationUpdate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)


class ConversationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    title: str
    agent_id: str
    messages: list[MessageOut] = Field(default_factory=list)
    created_at: str
    updated_at: str
