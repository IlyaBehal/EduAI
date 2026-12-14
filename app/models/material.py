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


class Material(Base):

    __tablename__ = "materials"

    id: Mapped[int] = mapped_column(
        primary_key=True
    )

    discipline_id: Mapped[int] = mapped_column(
        ForeignKey("disciplines.id"),
        index=True
    )

    title: Mapped[str] = mapped_column(
        String(255)
    )

    original_filename: Mapped[str] = mapped_column(
        String(255)
    )

    file_path: Mapped[str] = mapped_column(
        String(500)
    )

    file_type: Mapped[str] = mapped_column(
        String(20)
    )

    extracted_text: Mapped[str] = mapped_column(
        Text
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now()
    )