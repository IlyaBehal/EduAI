from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.exc import IntegrityError
from starlette.concurrency import run_in_threadpool

from app.core.database import get_db
from app.models.user import User
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token
)

from app.schemas.user import (
    UserCreate,
    UserResponse,
    UserLogin,
    TokenResponse
)

from app.core.dependencies import get_current_user
from app.core.enums import UserRole
from app.core.dependencies import require_roles

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=201
)
async def register(
    request: UserCreate,
    db: AsyncSession = Depends(get_db)
):

    email = request.email.lower()

    result = await db.execute(
        select(User).where(User.email == email)
    )

    existing_user = result.scalar_one_or_none()

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="Користувач з таким email вже існує"
        )

    hashed = await run_in_threadpool(
        hash_password,
        request.password
    )

    user = User(
        full_name=request.full_name,
        email=email,
        hashed_password=hashed,
        role="student"
    )

    db.add(user)

    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Не вдалося створити користувача"
        )

    await db.refresh(user)

    return user

@router.post("/login", response_model=TokenResponse)
async def login(
    request: UserLogin,
    db: AsyncSession = Depends(get_db)
):

    email = request.email.lower()

    result = await db.execute(
        select(User).where(User.email == email)
    )

    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=401,
            detail="Неправильний email або пароль"
        )

    valid_password = await run_in_threadpool(
        verify_password,
        request.password,
        user.hashed_password
    )

    if not valid_password:
        raise HTTPException(
            status_code=401,
            detail="Неправильний email або пароль"
        )

    if not user.is_active:
        raise HTTPException(
            status_code=403,
            detail="Обліковий запис неактивний"
        )

    access_token = create_access_token(user.id)

    return TokenResponse(
        access_token=access_token
    )


@router.get("/me", response_model=UserResponse)
async def me(
    current_user: User = Depends(get_current_user)
):
    return current_user


@router.get("/teacher-test")
async def teacher_test(
    current_user: User = Depends(
        require_roles(UserRole.TEACHER)
    )
):

    return {
        "message": "Доступ дозволено",
        "full_name": current_user.full_name,
        "role": current_user.role
    }