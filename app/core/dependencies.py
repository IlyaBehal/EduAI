from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from jwt.exceptions import InvalidTokenError

from app.core.database import get_db
from app.core.security import decode_access_token
from app.models.user import User
from app.core.enums import UserRole
from app.models.discipline import Discipline
import asyncio

from fastapi import WebSocket, WebSocketDisconnect

from app.core.database import AsyncSessionLocal


from sqlalchemy import select
from app.models.enrollment import Enrollment
from app.models.discipline import Discipline
from app.models.assignment import Assignment
from app.models.submission import Submission
from app.models.defense_session import DefenseSession

bearer_scheme = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db)
) -> User:

    credentials_exception = HTTPException(
        status_code=401,
        detail="Недійсний токен авторизації",
        headers={"WWW-Authenticate": "Bearer"}
    )

    if credentials is None:
        raise credentials_exception

    try:
        user_id = decode_access_token(
            credentials.credentials
        )

    except (InvalidTokenError, ValueError, TypeError):
        raise credentials_exception

    user = await db.get(User, user_id)

    if user is None:
        raise credentials_exception

    if not user.is_active:
        raise HTTPException(
            status_code=403,
            detail="Обліковий запис неактивний"
        )

    return user


def require_roles(*allowed_roles: UserRole):

    async def role_checker(
        current_user: User = Depends(get_current_user)
    ) -> User:

        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=403,
                detail="Недостатньо прав доступу"
            )

        return current_user

    return role_checker


async def authenticate_websocket(
    websocket: WebSocket
) -> int | None:

    try:
        data = await asyncio.wait_for(
            websocket.receive_json(),
            timeout=5
        )

        if not isinstance(data, dict):
            return None

        if data.get("type") != "auth":
            return None

        token = data.get("token")

        if not isinstance(token, str):
            return None

        user_id = decode_access_token(token)

        async with AsyncSessionLocal() as db:

            user = await db.get(User, user_id)

            if user is None or not user.is_active:
                return None

            return user.id

    except (
        InvalidTokenError,
        ValueError,
        TypeError,
        TimeoutError,
        WebSocketDisconnect
    ):
        return None


async def get_owned_discipline(
    discipline_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(UserRole.TEACHER)
    )
) -> Discipline:

    discipline = await db.get(
        Discipline,
        discipline_id
    )

    if discipline is None:
        raise HTTPException(
            status_code=404,
            detail="Дисципліну не знайдено"
        )

    if discipline.teacher_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="Ви не є викладачем цієї дисципліни"
        )

    return discipline



async def get_accessible_discipline(
    discipline_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
) -> Discipline:

    discipline = await db.get(
        Discipline,
        discipline_id
    )

    if discipline is None:
        raise HTTPException(
            status_code=404,
            detail="Дисципліну не знайдено"
        )

    if current_user.role == UserRole.ADMIN:
        return discipline

    if current_user.role == UserRole.TEACHER:

        if discipline.teacher_id == current_user.id:
            return discipline

    if current_user.role == UserRole.STUDENT:

        if discipline.is_active:

            result = await db.execute(
                select(Enrollment).where(
                    Enrollment.student_id == current_user.id,
                    Enrollment.discipline_id == discipline.id
                )
            )

            enrollment = result.scalar_one_or_none()

            if enrollment is not None:
                return discipline

    raise HTTPException(
        status_code=403,
        detail="Ви не маєте доступу до цієї дисципліни"
    )



async def check_discipline_access(
    user_id: int,
    discipline_id: int,
    db: AsyncSession
) -> bool:

    user = await db.get(User, user_id)
    discipline = await db.get(Discipline, discipline_id)

    if not user or not user.is_active or not discipline:
        return False

    if user.role == UserRole.ADMIN:
        return True

    if user.role == UserRole.TEACHER:
        return discipline.teacher_id == user.id

    if user.role == UserRole.STUDENT and discipline.is_active:

        result = await db.execute(
            select(Enrollment).where(
                Enrollment.student_id == user_id,
                Enrollment.discipline_id == discipline_id
            )
        )

        return result.scalar_one_or_none() is not None

    return False

async def get_accessible_defense(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> DefenseSession:

    session = await db.get(
        DefenseSession,
        session_id
    )

    if session is None:
        raise HTTPException(
            status_code=404,
            detail="Сесію захисту не знайдено"
        )

    submission = await db.get(
        Submission,
        session.submission_id
    )

    assignment = await db.get(
        Assignment,
        submission.assignment_id
    )

    allowed = await check_discipline_access(
        current_user.id,
        assignment.discipline_id,
        db
    )

    if not allowed:
        raise HTTPException(
            status_code=403,
            detail="Доступ заборонено"
        )

    if (
        current_user.role == UserRole.STUDENT
        and submission.student_id != current_user.id
    ):
        raise HTTPException(
            status_code=403,
            detail="Це не ваша сесія захисту"
        )

    return session