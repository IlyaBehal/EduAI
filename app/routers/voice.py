import time

from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import StreamingResponse

from app.schemas.chat import TTSRequest
from app.core.clients import client, elevenlabs_client

from fastapi import Depends
from app.core.dependencies import get_current_user

from app.core.config import (
    STT_MODEL,
    TTS_MODEL,
    TTS_OUTPUT_FORMAT,
    ELEVENLABS_VOICE_ID
)

router = APIRouter(
    dependencies=[Depends(get_current_user)]
)


@router.post("/transcribe")
async def transcribe(file: UploadFile = File(...)):

    start = time.perf_counter()

    audio = await file.read()

    if len(audio) > 25_000_000:
        raise HTTPException(
            status_code=413,
            detail="Аудіофайл занадто великий"
        )

    transcription = await client.audio.transcriptions.create(
        model=STT_MODEL,
        file=(file.filename, audio, file.content_type)
    )

    print(f"[STT] Total: {time.perf_counter() - start:.3f} s")

    return {"text": transcription.text}


@router.post("/tts")
async def text_to_speech(request: TTSRequest):

    async def generate():

        start = time.perf_counter()
        first_chunk = True

        audio = elevenlabs_client.text_to_speech.convert(
            text=request.text,
            voice_id=ELEVENLABS_VOICE_ID,
            model_id=TTS_MODEL,
            output_format=TTS_OUTPUT_FORMAT
        )

        async for chunk in audio:

            if first_chunk and chunk:
                print(f"[TTS] First chunk: {time.perf_counter() - start:.3f} s")
                first_chunk = False

            yield chunk

        print(f"[TTS] Total: {time.perf_counter() - start:.3f} s")

    return StreamingResponse(
        generate(),
        media_type="audio/mpeg"
    )