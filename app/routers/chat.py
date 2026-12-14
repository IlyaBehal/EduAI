import asyncio
import time

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from app.schemas.chat import Message, ChatRequest
from app.core.clients import client
from app.core.config import LLM_MODEL

from fastapi import Depends
from app.core.dependencies import get_current_user

router = APIRouter(
    dependencies=[Depends(get_current_user)]
)


@router.post("/chat")
async def chat(message: Message):

    await asyncio.sleep(5)

    return {"answer": f"Ви написали: {message.text}"}


@router.post("/chat/stream")
async def chat_stream(request: ChatRequest):

    async def generate():

        start = time.perf_counter()
        first_token = True

        stream = await client.responses.create(
            model=LLM_MODEL,
            instructions="Ти навчальний асистент. Відповідай українською мовою.",
            input=[
                message.model_dump()
                for message in request.messages
            ],
            max_output_tokens=500,
            stream=True
        )

        async for event in stream:

            if event.type == "response.output_text.delta":

                if first_token and event.delta:
                    print(f"[LLM] TTFT: {time.perf_counter() - start:.3f} s")
                    first_token = False

                yield event.delta

        print(f"[LLM] Total: {time.perf_counter() - start:.3f} s")

    return StreamingResponse(
        generate(),
        media_type="text/plain"
    )