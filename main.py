from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from app.routers import chat, voice, pipeline, auth, disciplines, materials

from app.routers import assignments
from app.routers import submissions
from app.routers import enrollments
from app.routers import defense
from app.routers import grades
from app.routers import conversations
from app.routers import dashboard

app = FastAPI()

BASE_DIR = Path(__file__).resolve().parent

app.mount(
    "/static",
    StaticFiles(directory=BASE_DIR / "static"),
    name="static"
)

app.include_router(chat.router)
app.include_router(voice.router)
app.include_router(pipeline.router)
app.include_router(auth.router)
app.include_router(disciplines.router)
app.include_router(materials.router)
app.include_router(assignments.router)
app.include_router(submissions.router)
app.include_router(enrollments.router)
app.include_router(defense.router)
app.include_router(grades.router)
app.include_router(conversations.router)
app.include_router(dashboard.router)




@app.get("/")
def home():
    return FileResponse(BASE_DIR / "static" / "index.html")