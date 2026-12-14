from fastapi import APIRouter, Depends, HTTPException

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.enums import UserRole

from app.core.dependencies import (
    require_roles,
    check_discipline_access,
    get_accessible_defense,
    get_current_user
)

from datetime import datetime, timezone

from app.services.defense import generate_defense_question
from app.schemas.defense import DefenseAnswer

from app.models.user import User
from app.models.assignment import Assignment
from app.models.submission import Submission
from app.models.defense_session import DefenseSession
from app.models.defense_message import DefenseMessage

from app.schemas.defense import (
    DefenseSessionResponse,
    DefenseMessageResponse
)


router = APIRouter(
    prefix="/defense",
    tags=["Defense"]
)


@router.post(
    "/start/{submission_id}",
    response_model=DefenseSessionResponse
)
async def start_defense(
    submission_id: int,
    current_user: User = Depends(
        require_roles(UserRole.STUDENT)
    ),
    db: AsyncSession = Depends(get_db)
):

    result = await db.execute(
        select(Submission)
        .where(Submission.id == submission_id)
        .with_for_update()
    )

    submission = result.scalar_one_or_none()

    if submission is None:
        raise HTTPException(
            status_code=404,
            detail="Роботу не знайдено"
        )

    if submission.student_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="Це не ваша робота"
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

    result = await db.execute(
        select(DefenseSession).where(
            DefenseSession.submission_id == submission.id
        )
    )

    existing_session = result.scalar_one_or_none()

    if existing_session:
        return existing_session

    if not assignment.is_active:
        raise HTTPException(
            status_code=400,
            detail="Завдання недоступне"
        )

    if submission.status != "submitted":
        raise HTTPException(
            status_code=400,
            detail="Неможливо розпочати захист"
        )

    session = DefenseSession(
        submission_id=submission.id,
        max_questions=assignment.defense_questions
    )

    submission.status = "in_defense"

    db.add(session)

    await db.commit()
    await db.refresh(session)

    return session


@router.get(
    "/{session_id}",
    response_model=DefenseSessionResponse
)
async def get_defense(
    session: DefenseSession = Depends(
        get_accessible_defense
    )
):

    return session


@router.get(
    "/{session_id}/messages",
    response_model=list[DefenseMessageResponse]
)
async def get_defense_messages(
    session: DefenseSession = Depends(
        get_accessible_defense
    ),
    db: AsyncSession = Depends(get_db)
):

    query = select(DefenseMessage).where(
        DefenseMessage.session_id == session.id
    ).order_by(DefenseMessage.id)

    result = await db.execute(query)

    return result.scalars().all()

async def lock_defense_session(
    session_id: int,
    db: AsyncSession
) -> DefenseSession:

    result = await db.execute(
        select(DefenseSession)
        .where(DefenseSession.id == session_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )

    return result.scalar_one()


@router.post(
    "/{session_id}/question",
    response_model=DefenseMessageResponse
)
async def get_first_question(
    session: DefenseSession = Depends(
        get_accessible_defense
    ),
    current_user: User = Depends(
        require_roles(UserRole.STUDENT)
    ),
    db: AsyncSession = Depends(get_db)
):

    session = await lock_defense_session(session.id, db)

    if session.status != "in_progress":
        raise HTTPException(
            status_code=400,
            detail="Захист вже завершено"
        )

    if session.questions_asked > 0:
        raise HTTPException(
            status_code=409,
            detail="Перше запитання вже сформовано"
        )

    submission = await db.get(
        Submission,
        session.submission_id
    )

    assignment = await db.get(
        Assignment,
        submission.assignment_id
    )

    question = await generate_defense_question(
        assignment,
        submission,
        session,
        []
    )

    message = DefenseMessage(
        session_id=session.id,
        role="assistant",
        content=question
    )

    db.add(message)

    session.questions_asked += 1

    await db.commit()
    await db.refresh(message)

    return message


@router.post("/{session_id}/answer")
async def answer_question(
    request: DefenseAnswer,
    session: DefenseSession = Depends(
        get_accessible_defense
    ),
    current_user: User = Depends(
        require_roles(UserRole.STUDENT)
    ),
    db: AsyncSession = Depends(get_db)
):

    session = await lock_defense_session(session.id, db)

    if session.status != "in_progress":
        raise HTTPException(
            status_code=400,
            detail="Захист вже завершено"
        )

    if session.questions_asked == 0:
        raise HTTPException(
            status_code=400,
            detail="Спочатку отримайте запитання"
        )

    if not request.content.strip():
        raise HTTPException(
            status_code=422,
            detail="Відповідь не може бути порожньою"
        )

    submission = await db.get(
        Submission,
        session.submission_id
    )

    assignment = await db.get(
        Assignment,
        submission.assignment_id
    )

    result = await db.execute(
        select(DefenseMessage)
        .where(
            DefenseMessage.session_id == session.id
        )
        .order_by(DefenseMessage.id)
    )

    messages = list(result.scalars().all())

    if not messages or messages[-1].role != "assistant":
        raise HTTPException(
            status_code=409,
            detail="Немає запитання для відповіді"
        )

    student_message = DefenseMessage(
        session_id=session.id,
        role="user",
        content=request.content
    )

    db.add(student_message)
    messages.append(student_message)

    # Якщо студент відповів на останнє запитання
    if session.questions_asked >= session.max_questions:

        session.status = "completed"
        session.completed_at = datetime.now(timezone.utc)

        submission.status = "pending_review"

        await db.commit()

        return {
            "status": "completed",
            "message": "Захист завершено"
        }

    # Генеруємо наступне запитання
    question = await generate_defense_question(
        assignment,
        submission,
        session,
        messages
    )

    assistant_message = DefenseMessage(
        session_id=session.id,
        role="assistant",
        content=question
    )

    db.add(assistant_message)

    session.questions_asked += 1

    await db.commit()

    return {
        "status": "in_progress",
        "question": question,
        "questions_asked": session.questions_asked,
        "max_questions": session.max_questions
    }


@router.get(
    "/by-submission/{submission_id}",
    response_model=DefenseSessionResponse
)
async def get_defense_by_submission(
    submission_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    submission = await db.get(
        Submission,
        submission_id
    )

    if not submission:

        raise HTTPException(
            status_code=404,
            detail="Роботу не знайдено"
        )

    assignment = await db.get(
        Assignment,
        submission.assignment_id
    )

    if not assignment:

        raise HTTPException(
            status_code=404,
            detail="Завдання не знайдено"
        )

    has_access = await check_discipline_access(
        current_user.id,
        assignment.discipline_id,
        db
    )

    if not has_access:

        raise HTTPException(
            status_code=403,
            detail="Доступ заборонено"
        )

    if (
        current_user.role == "student"
        and submission.student_id != current_user.id
    ):

        raise HTTPException(
            status_code=403,
            detail="Доступ заборонено"
        )

    result = await db.execute(

        select(DefenseSession).where(
            DefenseSession.submission_id == submission_id
        )

    )

    session = result.scalar_one_or_none()

    if not session:

        raise HTTPException(
            status_code=404,
            detail="Сесію захисту не знайдено"
        )

    return session