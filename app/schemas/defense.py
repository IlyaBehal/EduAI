from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class DefenseSessionResponse(BaseModel):

    id: int
    submission_id: int
    status: str
    max_questions: int
    questions_asked: int
    started_at: datetime
    completed_at: datetime | None

    model_config = ConfigDict(from_attributes=True)


class DefenseMessageResponse(BaseModel):

    id: int
    session_id: int
    role: str
    content: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DefenseAnswer(BaseModel):

    content: str = Field(
        min_length=1,
        max_length=10000
    )