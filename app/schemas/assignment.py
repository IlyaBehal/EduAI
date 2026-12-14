from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict


class AssignmentCreate(BaseModel):

    title: str = Field(min_length=2, max_length=255)

    description: str = Field(min_length=1, max_length=20000)

    criteria: str = Field(min_length=1, max_length=10000)

    max_score: int = Field(default=100, ge=1, le=100)

    defense_questions: int = Field(default=5, ge=1, le=15)


class AssignmentResponse(BaseModel):

    id: int
    discipline_id: int
    title: str
    description: str
    criteria: str
    max_score: int
    defense_questions: int
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)