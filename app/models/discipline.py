from datetime import datetime

from sqlalchemy import (
    String,
    Text,
    ForeignKey,
    DateTime,
    func
)

from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Discipline(Base):

    __tablename__ = "disciplines"

    id: Mapped[int] = mapped_column(
        primary_key=True
    )

    name: Mapped[str] = mapped_column(
        String(150)
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    teacher_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True
    )

    is_active: Mapped[bool] = mapped_column(
        default=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now()
    )