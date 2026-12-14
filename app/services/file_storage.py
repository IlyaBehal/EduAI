from pathlib import Path
from uuid import uuid4

import aiofiles

from fastapi import UploadFile, HTTPException

from app.core.config import (
    MATERIALS_DIR,
    MAX_FILE_SIZE,
    ALLOWED_EXTENSIONS
)


async def save_material_file(
    file: UploadFile,
    directory: Path = MATERIALS_DIR
) -> Path:

    extension = Path(
        file.filename or ""
    ).suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Дозволені лише PDF та DOCX"
        )
    
    directory.mkdir(parents=True, exist_ok=True)

    filename = f"{uuid4().hex}{extension}"

    file_path = directory / filename

    total_size = 0

    try:
        async with aiofiles.open(
            file_path, "wb"
        ) as output:

            while chunk := await file.read(1024 * 1024):

                total_size += len(chunk)

                if total_size > MAX_FILE_SIZE:
                    raise HTTPException(
                        status_code=413,
                        detail="Файл перевищує 20 МБ"
                    )

                await output.write(chunk)

        if total_size == 0:
            raise HTTPException(
                status_code=400,
                detail="Файл порожній"
            )

    except BaseException:
        file_path.unlink(missing_ok=True)
        raise

    return file_path