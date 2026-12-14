import os
from dotenv import load_dotenv
from pathlib import Path
load_dotenv()

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
ELEVENLABS_API_KEY = os.getenv("ELEVENLABS_API_KEY")
ELEVENLABS_VOICE_ID = os.getenv("ELEVENLABS_VOICE_ID")
DATABASE_URL = os.getenv("DATABASE_URL")

LLM_MODEL = "gpt-4.1-mini"
STT_MODEL = "gpt-transcribe"
TTS_MODEL = "eleven_flash_v2_5"
TTS_OUTPUT_FORMAT = "mp3_44100_128"

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")

JWT_ALGORITHM = "HS256"

ACCESS_TOKEN_EXPIRE_MINUTES = 60

if not JWT_SECRET_KEY:
    raise RuntimeError("JWT_SECRET_KEY is not configured")

BASE_DIR = Path(__file__).resolve().parents[2]

MATERIALS_DIR = BASE_DIR / "uploads" / "materials"

MAX_FILE_SIZE = 20 * 1024 * 1024

ALLOWED_EXTENSIONS = {".pdf", ".docx"}

EMBEDDING_MODEL = "text-embedding-3-small"

EMBEDDING_DIMENSIONS = 1536

SUBMISSIONS_DIR = BASE_DIR / "uploads" / "submissions"