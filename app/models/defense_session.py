from datetime import datetime

from sqlalchemy import (
    String, ForeignKey, DateTime, func
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class DefenseSession(Base):

    __tablename__ = "defense_sessions"

    id: Mapped[int] = mapped_column(primary_key=True)

    submission_id: Mapped[int] = mapped_column(
        ForeignKey("submissions.id"),
        unique=True
    )

    status: Mapped[str] = mapped_column(
        String(30),
        default="in_progress"
    )

    max_questions: Mapped[int]

    questions_asked: Mapped[int] = mapped_column(
        default=0
    )

    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True
    )