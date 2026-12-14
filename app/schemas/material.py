from datetime import datetime

from pydantic import BaseModel, ConfigDict


class MaterialResponse(BaseModel):

    id: int
    discipline_id: int
    title: str
    original_filename: str
    file_type: str
    created_at: datetime

    model_config = ConfigDict(
        from_attributes=True
    )