from sqlalchemy import ForeignKey, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class MaterialChunk(Base):

    __tablename__ = "material_chunks"

    id: Mapped[int] = mapped_column(primary_key=True)

    material_id: Mapped[int] = mapped_column(
        ForeignKey("materials.id", ondelete="CASCADE"),
        index=True
    )

    chunk_index: Mapped[int]

    content: Mapped[str] = mapped_column(Text)

    embedding: Mapped[list[float]] = mapped_column(JSONB)