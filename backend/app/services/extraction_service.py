
from pathlib import Path
from app.services.pdf_service import extract_pdf_text
from app.services.ocr_service import (
    extract_image_text,
    extract_scanned_pdf_text
)

def extract_document_text(file_path: str) -> dict:
    extension = Path(file_path).suffix.lower()

    if extension == ".pdf":
        text = extract_pdf_text(file_path)

        if len(text.strip()) < 30:
            text = extract_scanned_pdf_text(file_path)
            method = "ocr"
        else:
            method = "pdf_text"

    else:
        text = extract_image_text(file_path)
        method = "ocr"

    return {
        "text": text,
        "method": method,
        "success": bool(text.strip())
    }
