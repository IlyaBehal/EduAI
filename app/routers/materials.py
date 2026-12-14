from pathlib import Path

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    UploadFile,
    File,
    Form
)

from fastapi import Query

from app.services.rag import search_chunks

from fastapi.responses import FileResponse

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from starlette.concurrency import run_in_threadpool

from app.core.database import get_db

from app.core.dependencies import (
    get_owned_discipline,
    get_accessible_discipline
)

from app.models.discipline import Discipline
from app.models.material import Material

from app.schemas.material import MaterialResponse

from app.services.file_storage import save_material_file
from app.services.document_parser import extract_text

from app.services.rag import index_material


router = APIRouter(
    prefix="/disciplines",
    tags=["Materials"]
)


@router.post(
    "/{discipline_id}/materials",
    response_model=MaterialResponse,
    status_code=201
)
async def upload_material(
    title: str = Form(..., min_length=2, max_length=255),
    file: UploadFile = File(...),
    discipline: Discipline = Depends(get_owned_discipline),
    db: AsyncSession = Depends(get_db)
):

    if not discipline.is_active:
        raise HTTPException(
            status_code=400,
            detail="Дисципліна неактивна"
        )

    file_path = await save_material_file(file)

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

    material = Material(
        discipline_id=discipline.id,
        title=title,
        original_filename=(file.filename or "document")[:255],
        file_path=str(file_path),
        file_type=file_path.suffix[1:],
        extracted_text=text
    )

    db.add(material)


    try:
        await db.flush()

        await index_material(material, db)

        await db.commit()

    except Exception:
        await db.rollback()
        file_path.unlink(missing_ok=True)
        raise

    await db.refresh(material)

    return material


@router.get(
    "/{discipline_id}/materials",
    response_model=list[MaterialResponse]
)
async def get_materials(
    discipline: Discipline = Depends(
        get_accessible_discipline
    ),
    db: AsyncSession = Depends(get_db)
):

    query = (
        select(Material)
        .where(
            Material.discipline_id == discipline.id
        )
        .order_by(Material.created_at.desc())
    )

    result = await db.execute(query)

    return result.scalars().all()

@router.get(
    "/{discipline_id}/materials/{material_id}/download"
)
async def download_material(
    material_id: int,
    discipline: Discipline = Depends(
        get_accessible_discipline
    ),
    db: AsyncSession = Depends(get_db)
):

    material = await db.get(
        Material,
        material_id
    )

    if (
        material is None
        or material.discipline_id != discipline.id
    ):
        raise HTTPException(
            status_code=404,
            detail="Матеріал не знайдено"
        )

    file_path = Path(material.file_path)

    if not file_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Файл не знайдено"
        )

    return FileResponse(
        path=file_path,
        filename=material.original_filename,
        media_type="application/octet-stream"
    )



@router.get("/{discipline_id}/materials/search")
async def search_materials(
    question: str = Query(..., min_length=1, max_length=2000),
    discipline: Discipline = Depends(
        get_accessible_discipline
    ),
    db: AsyncSession = Depends(get_db)
):

    return await search_chunks(
        question,
        discipline.id,
        db
    )