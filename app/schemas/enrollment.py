from datetime import datetime

from pydantic import BaseModel, EmailStr, ConfigDict


class EnrollmentCreate(BaseModel):

    email: EmailStr


class EnrollmentResponse(BaseModel):

    id: int
    student_id: int
    discipline_id: int
    enrolled_at: datetime

    model_config = ConfigDict(from_attributes=True)


class EnrolledStudentResponse(BaseModel):

    id: int
    full_name: str
    email: EmailStr
    enrolled_at: datetime