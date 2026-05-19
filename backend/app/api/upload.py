import os
import uuid
from fastapi import APIRouter, UploadFile, File, HTTPException

from app.config import settings

router = APIRouter(prefix="/api", tags=["upload"])


@router.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename provided")

    ext = ""
    if "." in file.filename:
        ext = file.filename[file.filename.rindex(".") :]
    unique_filename = f"{uuid.uuid4().hex}{ext}"
    file_path = os.path.join(settings.UPLOAD_DIR, unique_filename)

    content = await file.read()
    with open(file_path, "wb") as f:
        f.write(content)

    return {
        "url": f"/uploads/{unique_filename}",
        "filename": file.filename,
        "content_type": file.content_type or "application/octet-stream",
        "size": len(content),
    }
