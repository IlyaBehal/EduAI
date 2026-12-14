from datetime import datetime
from pydantic import BaseModel, ConfigDict


class SubmissionResponse(BaseModel):

    id: int
    assignment_id: int
    student_id: int
    original_filename: str
    status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)