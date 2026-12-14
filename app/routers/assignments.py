from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db

from app.core.dependencies import (
    get_owned_discipline,
    get_accessible_discipline,
    get_current_user
)

from app.core.enums import UserRole
from app.models.user import User
from app.models.discipline import Discipline
from app.models.assignment import Assignment

from app.schemas.assignment import (
    AssignmentCreate,
    AssignmentResponse
)


router = APIRouter(
    prefix="/disciplines",
    tags=["Assignments"]
)


@router.post(
    "/{discipline_id}/assignments",
    response_model=AssignmentResponse,
    status_code=201
)
async def create_assignment(
    request: AssignmentCreate,
    discipline: Discipline = Depends(get_owned_discipline),
    db: AsyncSession = Depends(get_db)
):

    if not discipline.is_active:
        raise HTTPException(
            status_code=400,
            detail="Дисципліна неактивна"
        )

    assignment = Assignment(
        discipline_id=discipline.id,
        **request.model_dump()
    )

    db.add(assignment)

    await db.commit()
    await db.refresh(assignment)

    return assignment


@router.get(
    "/{discipline_id}/assignments",
    response_model=list[AssignmentResponse]
)
async def get_assignments(
    discipline: Discipline = Depends(get_accessible_discipline),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):

    query = select(Assignment).where(
        Assignment.discipline_id == discipline.id
    )

    if current_user.role == UserRole.STUDENT:
        query = query.where(
            Assignment.is_active.is_(True)
        )

    query = query.order_by(Assignment.id.desc())

    result = await db.execute(query)

    return result.scalars().all()


@router.get(
    "/{discipline_id}/assignments/{assignment_id}",
    response_model=AssignmentResponse
)
async def get_assignment(
    assignment_id: int,
    discipline: Discipline = Depends(get_accessible_discipline),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):

    assignment = await db.get(Assignment, assignment_id)

    if not assignment or assignment.discipline_id != discipline.id:
        raise HTTPException(
            status_code=404,
            detail="Завдання не знайдено"
        )

    if current_user.role == UserRole.STUDENT and not assignment.is_active:
        raise HTTPException(
            status_code=404,
            detail="Завдання недоступне"
        )

    return assignment