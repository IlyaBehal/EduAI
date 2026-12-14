from fastapi import APIRouter, Depends, HTTPException

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import (
    get_current_user,
    require_roles
)
from app.core.enums import UserRole

from app.models.user import User
from app.models.discipline import Discipline
from app.models.enrollment import Enrollment

from app.schemas.discipline import (
    DisciplineCreate,
    DisciplineResponse
)

from app.core.dependencies import (
    get_owned_discipline,
    get_accessible_discipline
)

from app.schemas.discipline import DisciplineUpdate

router = APIRouter(
    prefix="/disciplines",
    tags=["Disciplines"]
)


@router.post(
    "",
    response_model=DisciplineResponse,
    status_code=201
)
async def create_discipline(
    request: DisciplineCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(UserRole.TEACHER)
    )
):

    discipline = Discipline(
        name=request.name,
        description=request.description,
        teacher_id=current_user.id
    )

    db.add(discipline)

    await db.commit()

    await db.refresh(discipline)

    return discipline


@router.get(
    "",
    response_model=list[DisciplineResponse]
)
async def get_disciplines(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    if current_user.role == UserRole.TEACHER:

        query = select(Discipline).where(
            Discipline.teacher_id == current_user.id
        )

    elif current_user.role == UserRole.STUDENT:

        query = (
            select(Discipline)
            .join(
                Enrollment,
                Enrollment.discipline_id == Discipline.id
            )
            .where(
                Enrollment.student_id == current_user.id,
                Discipline.is_active.is_(True)
            )
        )

    elif current_user.role == UserRole.ADMIN:

        query = select(Discipline)

    else:

        raise HTTPException(
            status_code=403,
            detail="Недостатньо прав доступу"
        )

    query = query.order_by(Discipline.id)

    result = await db.execute(query)

    return result.scalars().all()


@router.get(
    "/{discipline_id}",
    response_model=DisciplineResponse
)
async def get_discipline(
    discipline: Discipline = Depends(
        get_accessible_discipline
    )
):

    return discipline


@router.patch(
    "/{discipline_id}",
    response_model=DisciplineResponse
)
async def update_discipline(
    request: DisciplineUpdate,
    discipline: Discipline = Depends(
        get_owned_discipline
    ),
    db: AsyncSession = Depends(get_db)
):

    update_data = request.model_dump(
        exclude_unset=True
    )

    if (
        "name" in update_data
        and update_data["name"] is None
    ):
        raise HTTPException(
            status_code=422,
            detail="Назва не може бути null"
        )

    if (
        "is_active" in update_data
        and update_data["is_active"] is None
    ):
        raise HTTPException(
            status_code=422,
            detail="Статус не може бути null"
        )

    for field, value in update_data.items():

        setattr(discipline, field, value)

    await db.commit()

    await db.refresh(discipline)

    return discipline