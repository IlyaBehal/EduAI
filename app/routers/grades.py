from fastapi import APIRouter, Depends, HTTPException

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.enums import UserRole

from app.core.dependencies import (
    get_accessible_defense,
    require_roles
)

from app.models.user import User
from app.models.assignment import Assignment
from app.models.submission import Submission
from app.models.defense_session import DefenseSession
from app.models.defense_message import DefenseMessage
from app.models.grade import Grade

from app.schemas.grade import GradeResponse

from app.services.grading import evaluate_submission

from datetime import datetime, timezone

from app.schemas.grade import GradeReview

router = APIRouter(
    prefix="/defense",
    tags=["Grades"]
)


@router.post(
    "/{session_id}/evaluate",
    response_model=GradeResponse
)
async def evaluate_defense(
    session: DefenseSession = Depends(
        get_accessible_defense
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.STUDENT,
            UserRole.TEACHER
        )
    ),
    db: AsyncSession = Depends(get_db)
):

    result = await db.execute(
        select(DefenseSession)
        .where(DefenseSession.id == session.id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )

    session = result.scalar_one()

    if session.status != "completed":
        raise HTTPException(
            status_code=400,
            detail="Захист ще не завершено"
        )

    result = await db.execute(
        select(Grade).where(
            Grade.submission_id == session.submission_id
        )
    )

    existing_grade = result.scalar_one_or_none()

    if existing_grade:
        return existing_grade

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

    try:
        ai_result = await evaluate_submission(
            assignment,
            submission,
            messages
        )

    except Exception:
        await db.rollback()

        raise HTTPException(
            status_code=502,
            detail="Не вдалося отримати оцінку від ШІ"
        )

    grade = Grade(
        submission_id=submission.id,
        ai_score=ai_result.score,
        max_score=assignment.max_score,
        ai_feedback=ai_result.feedback
    )

    db.add(grade)

    await db.commit()
    await db.refresh(grade)

    return grade


@router.get(
    "/{session_id}/grade",
    response_model=GradeResponse
)
async def get_grade(
    session: DefenseSession = Depends(
        get_accessible_defense
    ),
    db: AsyncSession = Depends(get_db)
):

    result = await db.execute(
        select(Grade).where(
            Grade.submission_id == session.submission_id
        )
    )

    grade = result.scalar_one_or_none()

    if grade is None:
        raise HTTPException(
            status_code=404,
            detail="Оцінку ще не сформовано"
        )

    return grade


@router.post(
    "/{session_id}/review",
    response_model=GradeResponse
)
async def review_grade(
    request: GradeReview,
    session: DefenseSession = Depends(
        get_accessible_defense
    ),
    current_user: User = Depends(
        require_roles(UserRole.TEACHER)
    ),
    db: AsyncSession = Depends(get_db)
):

    result = await db.execute(
        select(Grade)
        .where(
            Grade.submission_id == session.submission_id
        )
        .with_for_update()
        .execution_options(populate_existing=True)
    )

    grade = result.scalar_one_or_none()

    if grade is None:
        raise HTTPException(
            status_code=404,
            detail="Оцінку ще не сформовано"
        )

    submission = await db.get(
        Submission,
        session.submission_id
    )

    if request.action == "approve":

        grade.final_score = grade.ai_score
        grade.status = "approved"

        submission.status = "graded"

    elif request.action == "override":

        if request.final_score is None:
            raise HTTPException(
                status_code=422,
                detail="Вкажіть остаточну оцінку"
            )

        if request.final_score > grade.max_score:
            raise HTTPException(
                status_code=422,
                detail="Оцінка перевищує максимальний бал"
            )

        grade.final_score = request.final_score
        grade.status = "overridden"

        submission.status = "graded"

    elif request.action == "reject":

        grade.final_score = None
        grade.status = "rejected"

        submission.status = "pending_review"

    grade.teacher_feedback = request.teacher_feedback

    grade.reviewed_by = current_user.id

    grade.reviewed_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(grade)

    return grade