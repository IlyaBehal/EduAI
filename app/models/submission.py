from datetime import datetime

from sqlalchemy import (
    String, Text, ForeignKey,
    DateTime, UniqueConstraint, func
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Submission(Base):

    __tablename__ = "submissions"

    __table_args__ = (
        UniqueConstraint(
            "assignment_id",
            "student_id",
            name="uq_assignment_student"
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    assignment_id: Mapped[int] = mapped_column(
        ForeignKey("assignments.id"),
        index=True
    )

    student_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True
    )

    original_filename: Mapped[str] = mapped_column(String(255))

    file_path: Mapped[str] = mapped_column(String(500))

    extracted_text: Mapped[str] = mapped_column(Text)

    status: Mapped[str] = mapped_column(
        String(30),
        default="submitted"
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now()
    )