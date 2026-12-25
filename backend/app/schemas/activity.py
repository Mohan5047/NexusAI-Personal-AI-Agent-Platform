"""Activity history response schema."""

from pydantic import BaseModel, ConfigDict


class ActivityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    activity_type: str
    description: str
    metadata: dict | None = None
    created_at: str
