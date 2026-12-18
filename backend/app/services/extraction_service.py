
from pathlib import Path
from app.services.pdf_service import extract_pdf_text
from app.services.ocr_service import (
    extract_image_text,
    extract_scanned_pdf_text
)


def extract_document_text(file_path: str) -> dict:
    extension = Path(file_path).suffix.lower()

    try:
        if extension == ".pdf":
            text = extract_pdf_text(file_path)

            if len(text.strip()) < 30:
                method = "ocr"
                text = extract_scanned_pdf_text(file_path)
            else:
                method = "pdf_text"

        else:
            method = "ocr"
            text = extract_image_text(file_path)

        return {
            "text": text,
            "method": method,
            "success": bool(text.strip()),
            "error": None
        }

    except Exception as error:
        return {
            "text": "",
            "method": "ocr" if extension != ".pdf" else "pdf_or_ocr",
            "success": False,
            "error": str(error)
        }
