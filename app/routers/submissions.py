from pathlib import Path

from fastapi import (
    APIRouter, Depends, HTTPException,
    UploadFile, File
)
from fastapi.responses import FileResponse

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from starlette.concurrency import run_in_threadpool

from app.core.database import get_db
from app.core.config import SUBMISSIONS_DIR
from app.core.enums import UserRole

from app.core.dependencies import (
    get_current_user,
    get_accessible_discipline,
    require_roles
)

from app.models.user import User
from app.models.discipline import Discipline
from app.models.assignment import Assignment
from app.models.submission import Submission

from app.schemas.submission import SubmissionResponse

from app.services.file_storage import save_material_file
from app.services.document_parser import extract_text


router = APIRouter(
    prefix="/disciplines",
    tags=["Submissions"]
)


@router.post(
    "/{discipline_id}/assignments/{assignment_id}/submissions",
    response_model=SubmissionResponse,
    status_code=201
)
async def create_submission(
    assignment_id: int,
    file: UploadFile = File(...),
    discipline: Discipline = Depends(get_accessible_discipline),
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
    db: AsyncSession = Depends(get_db)
):

    assignment = await db.get(Assignment, assignment_id)

    if not assignment or assignment.discipline_id != discipline.id:
        raise HTTPException(
            status_code=404,
            detail="Завдання не знайдено"
        )

    if not assignment.is_active or not discipline.is_active:
        raise HTTPException(
            status_code=400,
            detail="Завдання недоступне"
        )

    result = await db.execute(
        select(Submission).where(
            Submission.assignment_id == assignment.id,
            Submission.student_id == current_user.id
        )
    )

    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=409,
            detail="Ви вже завантажили роботу"
        )

    file_path = await save_material_file(
        file,
        SUBMISSIONS_DIR
    )

    try:
        text = await run_in_threadpool(
            extract_text,
            file_path
        )

        if not text.strip():
            raise ValueError("Документ не містить тексту")

    except Exception:
        file_path.unlink(missing_ok=True)

        raise HTTPException(
            status_code=422,
            detail="Не вдалося витягнути текст із документа"
        )

    submission = Submission(
        assignment_id=assignment.id,
        student_id=current_user.id,
        original_filename=(file.filename or "document")[:255],
        file_path=str(file_path),
        extracted_text=text
    )

    db.add(submission)

    try:
        await db.commit()

    except IntegrityError:
        await db.rollback()
        file_path.unlink(missing_ok=True)

        raise HTTPException(
            status_code=409,
            detail="Не вдалося зберегти роботу"
        )

    except Exception:
        await db.rollback()
        file_path.unlink(missing_ok=True)
        raise

    await db.refresh(submission)

    return submission


@router.get(
    "/{discipline_id}/assignments/{assignment_id}/submissions",
    response_model=list[SubmissionResponse]
)
async def get_submissions(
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

    query = select(Submission).where(
        Submission.assignment_id == assignment.id
    )

    if current_user.role == UserRole.STUDENT:
        query = query.where(
            Submission.student_id == current_user.id
        )

    result = await db.execute(
        query.order_by(Submission.id.desc())
    )

    return result.scalars().all()


@router.get(
    "/{discipline_id}/assignments/{assignment_id}/submissions/{submission_id}/download"
)
async def download_submission(
    assignment_id: int,
    submission_id: int,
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

    submission = await db.get(Submission, submission_id)

    if not submission or submission.assignment_id != assignment.id:
        raise HTTPException(
            status_code=404,
            detail="Роботу не знайдено"
        )

    if (
        current_user.role == UserRole.STUDENT
        and submission.student_id != current_user.id
    ):
        raise HTTPException(
            status_code=403,
            detail="Доступ заборонено"
        )

    file_path = Path(submission.file_path)

    if not file_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Файл не знайдено"
        )

    return FileResponse(
        path=file_path,
        filename=submission.original_filename,
        media_type="application/octet-stream"
    )