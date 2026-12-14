from fastapi import APIRouter, Depends, HTTPException

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user

from app.models.user import User
from app.models.discipline import Discipline
from app.models.enrollment import Enrollment
from app.models.assignment import Assignment
from app.models.submission import Submission
from app.models.grade import Grade


router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboard"]
)


@router.get("")
async def get_dashboard(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    is_teacher = current_user.role == "teacher"

    if is_teacher:

        discipline_query = select(Discipline).where(
            Discipline.teacher_id == current_user.id
        )

    elif current_user.role == "student":

        discipline_query = (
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

    else:

        raise HTTPException(
            status_code=403,
            detail="Недоступна роль користувача"
        )


    result = await db.execute(discipline_query)

    disciplines = result.scalars().all()

    discipline_ids = [
        discipline.id for discipline in disciplines
    ]

    disciplines_map = {
        discipline.id: discipline.name
        for discipline in disciplines
    }


    assignment_query = select(Assignment).where(
        Assignment.discipline_id.in_(discipline_ids)
    )

    if not is_teacher:

        assignment_query = assignment_query.where(
            Assignment.is_active.is_(True)
        )

    result = await db.execute(assignment_query)

    assignments = result.scalars().all()

    assignment_ids = [
        assignment.id for assignment in assignments
    ]

    assignments_map = {
        assignment.id: assignment
        for assignment in assignments
    }


    submission_query = (
        select(
            Submission,
            Grade,
            User.full_name
        )
        .outerjoin(
            Grade,
            Grade.submission_id == Submission.id
        )
        .join(
            User,
            User.id == Submission.student_id
        )
        .where(
            Submission.assignment_id.in_(assignment_ids)
        )
    )

    if not is_teacher:

        submission_query = submission_query.where(
            Submission.student_id == current_user.id
        )

    result = await db.execute(submission_query)

    rows = result.all()


    submissions = []

    for submission, grade, student_name in rows:

        assignment = assignments_map[
            submission.assignment_id
        ]

        submissions.append({

            "id": submission.id,

            "assignment_id": assignment.id,

            "assignment_title": assignment.title,

            "discipline_id": assignment.discipline_id,

            "discipline_name": disciplines_map[
                assignment.discipline_id
            ],

            "student_id": submission.student_id,

            "student_name": student_name,

            "original_filename":
                submission.original_filename,

            "status": submission.status,

            "created_at": submission.created_at,

            "grade": {

                "ai_score": grade.ai_score,

                "final_score": grade.final_score,

                "max_score": grade.max_score,

                "status": grade.status,

                "ai_feedback": grade.ai_feedback,

                "teacher_feedback": grade.teacher_feedback

            } if grade else None

        })


    student_count = 0

    if is_teacher:

        result = await db.execute(

            select(Enrollment.student_id)
            .where(
                Enrollment.discipline_id.in_(
                    discipline_ids
                )
            )
            .distinct()
        )

        student_count = len(result.scalars().all())


    graded_submissions = [

        submission
        for submission in submissions

        if submission["grade"] is not None
        and submission["grade"]["final_score"] is not None
    ]


    average_score = None

    if graded_submissions:

        average_score = round(

            sum(
                submission["grade"]["final_score"]
                / submission["grade"]["max_score"] * 100

                for submission in graded_submissions
            )

            / len(graded_submissions),

            1
        )


    return {

        "statistics": {

            "disciplines": len(disciplines),

            "assignments": len(assignments),

            "submissions": len(submissions),

            "students": student_count,

            "pending_review": sum(

                submission["status"] == "pending_review"

                for submission in submissions
            ),

            "graded": len(graded_submissions),

            "average_score": average_score
        },

        "assignments": [

            {

                "id": assignment.id,

                "discipline_id":
                    assignment.discipline_id,

                "discipline_name": disciplines_map[
                    assignment.discipline_id
                ],

                "title": assignment.title,

                "description": assignment.description,

                "criteria": assignment.criteria,

                "max_score": assignment.max_score,

                "defense_questions":
                    assignment.defense_questions,

                "is_active": assignment.is_active,

                "created_at": assignment.created_at

            }

            for assignment in assignments
        ],

        "submissions": submissions
    }