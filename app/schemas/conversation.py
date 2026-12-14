from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict


class ConversationCreate(BaseModel):

    title: str = Field(
        default="Нова консультація",
        min_length=1,
        max_length=255
    )


class ConversationResponse(BaseModel):

    id: int
    user_id: int
    discipline_id: int
    title: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MessageResponse(BaseModel):

    id: int
    conversation_id: int
    role: str
    content: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)