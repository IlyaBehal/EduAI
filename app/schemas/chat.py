from pydantic import BaseModel
from typing import Literal
from pydantic import Field

class Message(BaseModel):
    text: str


class TTSRequest(BaseModel):
    text: str


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    discipline_id: int | None = None


class ConversationChatRequest(BaseModel):

    conversation_id: int = Field(gt=0)

    content: str = Field(
        min_length=1,
        max_length=10000
    )