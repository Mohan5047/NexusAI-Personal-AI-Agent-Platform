"""Message request and response schemas."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

MessageRole = Literal["user", "assistant"]


class MessageCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=8000)
    agent_id: str | None = Field(default=None, max_length=64)


class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    conversation_id: str
    user_id: str
    role: MessageRole
    content: str
    agent_id: str | None = None
    created_at: str


class MessageSendResponse(BaseModel):
    user_message: MessageOut
    assistant_message: MessageOut
    conversation_title: str
