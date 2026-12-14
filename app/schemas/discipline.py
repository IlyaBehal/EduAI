from datetime import datetime

from pydantic import BaseModel, Field, ConfigDict


class DisciplineCreate(BaseModel):

    name: str = Field(min_length=2, max_length=150)

    description: str | None = Field(
        default=None,
        max_length=5000
    )


class DisciplineResponse(BaseModel):

    id: int
    name: str
    description: str | None
    teacher_id: int
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DisciplineUpdate(BaseModel):

    name: str | None = Field(
        default=None,
        min_length=2,
        max_length=150
    )

    description: str | None = Field(
        default=None,
        max_length=5000
    )

    is_active: bool | None = None