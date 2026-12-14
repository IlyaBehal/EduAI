from openai import AsyncOpenAI
from elevenlabs.client import AsyncElevenLabs

from app.core.config import (
    OPENAI_API_KEY,
    ELEVENLABS_API_KEY
)

client = AsyncOpenAI(
    api_key=OPENAI_API_KEY
)

elevenlabs_client = AsyncElevenLabs(
    api_key=ELEVENLABS_API_KEY
)