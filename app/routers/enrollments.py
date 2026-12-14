from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_owned_discipline
from app.core.enums import UserRole

from app.models.user import User
from app.models.discipline import Discipline
from app.models.enrollment import Enrollment

from app.schemas.enrollment import (
    EnrollmentCreate,
    EnrollmentResponse,
    EnrolledStudentResponse
)


router = APIRouter(
    prefix="/disciplines",
    tags=["Enrollments"]
)


@router.post(
    "/{discipline_id}/enroll",
    response_model=EnrollmentResponse,
    status_code=201
)
async def enroll_student(
    request: EnrollmentCreate,
    discipline: Discipline = Depends(get_owned_discipline),
    db: AsyncSession = Depends(get_db)
):

    if not discipline.is_active:
        raise HTTPException(
            status_code=400,
            detail="Дисципліна неактивна"
        )

    result = await db.execute(
        select(User).where(
            User.email == request.email.lower(),
            User.role == UserRole.STUDENT,
            User.is_active.is_(True)
        )
    )

    student = result.scalar_one_or_none()

    if student is None:
        raise HTTPException(
            status_code=404,
            detail="Студента не знайдено"
        )

    result = await db.execute(
        select(Enrollment).where(
            Enrollment.student_id == student.id,
            Enrollment.discipline_id == discipline.id
        )
    )

    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=409,
            detail="Студент вже зарахований"
        )

    enrollment = Enrollment(
        student_id=student.id,
        discipline_id=discipline.id
    )

    db.add(enrollment)

    try:
        await db.commit()

    except IntegrityError:
        await db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Не вдалося зарахувати студента"
        )

    await db.refresh(enrollment)

    return enrollment


@router.get(
    "/{discipline_id}/students",
    response_model=list[EnrolledStudentResponse]
)
async def get_discipline_students(
    discipline: Discipline = Depends(get_owned_discipline),
    db: AsyncSession = Depends(get_db)
):

    query = select(
        User.id,
        User.full_name,
        User.email,
        Enrollment.enrolled_at
    ).join(
        Enrollment,
        Enrollment.student_id == User.id
    ).where(
        Enrollment.discipline_id == discipline.id
    ).order_by(User.full_name)

    result = await db.execute(query)

    return result.mappings().all()