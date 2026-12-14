from datetime import datetime

from sqlalchemy import (
    ForeignKey,
    DateTime,
    UniqueConstraint,
    func
)

from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Enrollment(Base):

    __tablename__ = "enrollments"

    __table_args__ = (
        UniqueConstraint(
            "student_id",
            "discipline_id",
            name="uq_student_discipline"
        ),
    )

    id: Mapped[int] = mapped_column(
        primary_key=True
    )

    student_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True
    )

    discipline_id: Mapped[int] = mapped_column(
        ForeignKey("disciplines.id"),
        index=True
    )

    enrolled_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now()
    )