from datetime import datetime

from sqlalchemy import (
    String, Text, ForeignKey, DateTime, func
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class DefenseMessage(Base):

    __tablename__ = "defense_messages"

    id: Mapped[int] = mapped_column(primary_key=True)

    session_id: Mapped[int] = mapped_column(
        ForeignKey("defense_sessions.id"),
        index=True
    )

    role: Mapped[str] = mapped_column(String(20))

    content: Mapped[str] = mapped_column(Text)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now()
    )