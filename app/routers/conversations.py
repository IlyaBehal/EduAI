from fastapi import APIRouter, Depends, HTTPException

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db

from app.core.dependencies import (
    get_current_user,
    get_accessible_discipline,
    check_discipline_access
)

from app.models.user import User
from app.models.discipline import Discipline
from app.models.conversation import Conversation
from app.models.message import Message

from app.schemas.conversation import (
    ConversationCreate,
    ConversationResponse,
    MessageResponse
)


router = APIRouter(tags=["Conversations"])


@router.post(
    "/disciplines/{discipline_id}/conversations",
    response_model=ConversationResponse,
    status_code=201
)
async def create_conversation(
    request: ConversationCreate,
    discipline: Discipline = Depends(get_accessible_discipline),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):

    conversation = Conversation(
        user_id=current_user.id,
        discipline_id=discipline.id,
        title=request.title
    )

    db.add(conversation)

    await db.commit()
    await db.refresh(conversation)

    return conversation


@router.get(
    "/disciplines/{discipline_id}/conversations",
    response_model=list[ConversationResponse]
)
async def get_conversations(
    discipline: Discipline = Depends(get_accessible_discipline),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):

    query = select(Conversation).where(
        Conversation.discipline_id == discipline.id,
        Conversation.user_id == current_user.id
    ).order_by(Conversation.id.desc())

    result = await db.execute(query)

    return result.scalars().all()


@router.get(
    "/conversations/{conversation_id}/messages",
    response_model=list[MessageResponse]
)
async def get_messages(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):

    conversation = await db.get(
        Conversation,
        conversation_id
    )

    if conversation is None:
        raise HTTPException(
            status_code=404,
            detail="Чат не знайдено"
        )

    if conversation.user_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="Це не ваш чат"
        )

    allowed = await check_discipline_access(
        current_user.id,
        conversation.discipline_id,
        db
    )

    if not allowed:
        raise HTTPException(
            status_code=403,
            detail="Доступ заборонено"
        )

    query = select(Message).where(
        Message.conversation_id == conversation.id
    ).order_by(Message.id)

    result = await db.execute(query)

    return result.scalars().all()