from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
from typing import Literal

class AIGradeResult(BaseModel):

    score: int = Field(ge=0)

    feedback: str = Field(min_length=1)


class GradeResponse(BaseModel):

    id: int
    submission_id: int

    ai_score: int
    max_score: int
    ai_feedback: str

    final_score: int | None
    teacher_feedback: str | None
    reviewed_by: int | None

    status: str

    created_at: datetime
    reviewed_at: datetime | None

    model_config = ConfigDict(from_attributes=True)


class GradeReview(BaseModel):

    action: Literal[
        "approve",
        "override",
        "reject"
    ]

    final_score: int | None = Field(
        default=None,
        ge=0
    )

    teacher_feedback: str | None = Field(
        default=None,
        max_length=10000
    )