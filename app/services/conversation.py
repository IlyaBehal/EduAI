from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.conversation import Conversation
from app.models.message import Message

from app.core.dependencies import check_discipline_access


async def get_user_conversation(
    conversation_id: int,
    user_id: int,
    db: AsyncSession
) -> Conversation | None:

    conversation = await db.get(
        Conversation,
        conversation_id
    )

    if conversation is None:
        return None

    if conversation.user_id != user_id:
        return None

    allowed = await check_discipline_access(
        user_id,
        conversation.discipline_id,
        db
    )

    if not allowed:
        return None

    return conversation


async def load_history(
    conversation_id: int,
    db: AsyncSession
) -> list[dict]:

    query = (
        select(Message)
        .where(
            Message.conversation_id == conversation_id
        )
        .order_by(Message.id.desc())
        .limit(20)
    )

    result = await db.execute(query)

    messages = list(result.scalars().all())

    messages.reverse()

    return [
        {
            "role": message.role,
            "content": message.content
        }
        for message in messages
    ]


async def save_exchange(
    conversation_id: int,
    user_content: str,
    assistant_content: str,
    db: AsyncSession
):

    db.add_all([
        Message(
            conversation_id=conversation_id,
            role="user",
            content=user_content
        ),
        Message(
            conversation_id=conversation_id,
            role="assistant",
            content=assistant_content
        )
    ])

    await db.commit()