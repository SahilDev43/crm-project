from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from app.services.openai_service import AskAiError, answer_question

import app.db.models
from app.api import api_router
from app.common.exceptions import AppException
from app.core.config import settings
from app.core.logging import configure_logging
from app.core.scheduler import shutdown_scheduler, start_scheduler
from app.db.health import check_database


configure_logging()


@asynccontextmanager
async def lifespan(app: FastAPI):

    database_ok = await check_database()

    if database_ok:
        print("✅ Database Connected")
    else:
        print("❌ Database Connection Failed")

    start_scheduler()

    try:
        yield
    finally:
        shutdown_scheduler()

# Create FastAPI application ONLY ONCE
app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    lifespan=lifespan,
)


@app.get("/ask-ai")
async def ask(question: str):

    try:
        answer, source = await answer_question(question)
    except AskAiError as exc:
        return JSONResponse(
            status_code=502,
            content={"question": question, "error": str(exc)},
        )

    return {
        "question": question,
        "answer": answer,
        "source": source,
    }

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

# Serve uploaded files
app.mount(
    "/storage",
    StaticFiles(directory="storage"),
    name="storage",
)


# Register API routes
app.include_router(
    api_router,
    prefix=settings.API_V1_STR,
)


# Global application exception handler
@app.exception_handler(AppException)
async def app_exception_handler(
    request: Request,
    exc: AppException,
) -> JSONResponse:

    return JSONResponse(
        status_code=exc.status_code,
        content={
            "detail": exc.detail
        },
    )

@app.get("/")
async def root():
    return {
        "message": "CRM API Running"
    }


@app.get("/health")
async def health():
    return {
        "application": "healthy",
        "database": await check_database(),
    }