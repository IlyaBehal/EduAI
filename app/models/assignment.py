from datetime import datetime

from sqlalchemy import String, Text, ForeignKey, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Assignment(Base):

    __tablename__ = "assignments"

    id: Mapped[int] = mapped_column(primary_key=True)

    discipline_id: Mapped[int] = mapped_column(
        ForeignKey("disciplines.id"),
        index=True
    )

    title: Mapped[str] = mapped_column(String(255))

    description: Mapped[str] = mapped_column(Text)

    criteria: Mapped[str] = mapped_column(Text)

    max_score: Mapped[int] = mapped_column(default=100)

    defense_questions: Mapped[int] = mapped_column(default=5)

    is_active: Mapped[bool] = mapped_column(default=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now()
    )