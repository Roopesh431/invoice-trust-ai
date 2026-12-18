
import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")

class Settings:
    PROJECT_NAME = "Invoice Trust AI"
    VERSION = "1.0.0"

    DATABASE_URL = os.getenv(
        "DATABASE_URL",
        f"sqlite:///{BASE_DIR / 'invoices.db'}"
    )

    UPLOAD_DIR = BASE_DIR / os.getenv(
        "UPLOAD_DIR", "storage/uploads"
    )

    PROCESSED_DIR = BASE_DIR / os.getenv(
        "PROCESSED_DIR", "storage/processed"
    )

    MAX_FILE_SIZE_MB = int(os.getenv("MAX_FILE_SIZE_MB", "10"))

settings = Settings()

settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
settings.PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
