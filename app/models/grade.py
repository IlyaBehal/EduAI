from datetime import datetime

from sqlalchemy import (
    String, Text, ForeignKey,
    DateTime, func
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Grade(Base):

    __tablename__ = "grades"

    id: Mapped[int] = mapped_column(primary_key=True)

    submission_id: Mapped[int] = mapped_column(
        ForeignKey("submissions.id"),
        unique=True
    )

    ai_score: Mapped[int]

    max_score: Mapped[int]

    ai_feedback: Mapped[str] = mapped_column(Text)

    final_score: Mapped[int | None] = mapped_column(
        nullable=True
    )

    teacher_feedback: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    reviewed_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"),
        nullable=True
    )

    status: Mapped[str] = mapped_column(
        String(30),
        default="pending"
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    reviewed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True
    )