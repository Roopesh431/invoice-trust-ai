
from pathlib import Path
from PIL import Image
import pytesseract
import pymupdf

def extract_image_text(file_path: str) -> str:
    image = Image.open(file_path)
    return pytesseract.image_to_string(image)

def extract_scanned_pdf_text(file_path: str) -> str:
    text_parts = []

    with pymupdf.open(file_path) as document:
        for page in document:
            pix = page.get_pixmap(matrix=pymupdf.Matrix(2, 2))
            image = Image.frombytes(
                "RGB",
                [pix.width, pix.height],
                pix.samples
            )
            text_parts.append(pytesseract.image_to_string(image))

    return "\n".join(text_parts).strip()
