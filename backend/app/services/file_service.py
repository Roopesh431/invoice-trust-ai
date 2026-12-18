
import uuid
from pathlib import Path
from fastapi import UploadFile, HTTPException
from app.config import settings

ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg"}

async def save_uploaded_file(file: UploadFile):
    original_name = Path(file.filename or "").name
    extension = Path(original_name).suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Only PDF, PNG and JPG files are supported."
        )

    content = await file.read()
    max_size = settings.MAX_FILE_SIZE_MB * 1024 * 1024

    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    if len(content) > max_size:
        raise HTTPException(status_code=400, detail="File exceeds the size limit.")

    if extension == ".pdf" and not content.startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="Invalid PDF file.")

    if extension in {".png", ".jpg", ".jpeg"}:
        from PIL import Image
        from io import BytesIO

        try:
            image = Image.open(BytesIO(content))
            image.verify()
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid image file.")

    stored_name = f"{uuid.uuid4().hex}{extension}"
    destination = settings.UPLOAD_DIR / stored_name
    destination.write_bytes(content)

    return {
        "original_filename": original_name,
        "file_path": str(destination),
        "stored_filename": stored_name
    }
