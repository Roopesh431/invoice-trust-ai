
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import init_db
from app.routes.invoices import router as invoice_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="AI-powered invoice extraction and verification system",
    lifespan=lifespan
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(invoice_router)


@app.get("/")
def root():
    return {
        "message": "Welcome to Invoice Trust AI",
        "status": "running",
        "version": settings.VERSION
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "database": "configured"
    }
