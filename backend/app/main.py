from contextlib import asynccontextmanager

import logging

import asyncpg

from fastapi import Depends, FastAPI, Request
from sqlalchemy.exc import DataError, DBAPIError, IntegrityError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from app.services.openai_service import AskAiError, answer_question

import app.db.models
from app.api import api_router
from app.common.exceptions import AppException
from app.core.config import settings
from app.core.cors import PathAwareCORSMiddleware
from app.core.logging import configure_logging
from app.core.slashes import SlashTolerantMiddleware
from app.common.access import ALL_COMPANIES
from app.modules.permissions.dependencies import require_permission
from app.core.scheduler import shutdown_scheduler, start_scheduler
from app.db.health import check_database


configure_logging()

logger = logging.getLogger(__name__)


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


# The assistant answers from live CRM data (leads, deals, invoices,
# salaries), so it must never be reachable without a logged-in user.
# It also answers across all companies, so it is limited to users who are
# allowed to see every company's data.
@app.get("/ask-ai", dependencies=[Depends(require_permission(ALL_COMPANIES))])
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
    PathAwareCORSMiddleware,
    public_prefix=f"{settings.API_V1_STR}/public",
    private_origins=settings.cors_origins,
)

# `/auth/me` and `/auth/me/` reach the same route, with no redirect.
app.add_middleware(SlashTolerantMiddleware, router=app.router)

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

# Database errors that slipped past service-level validation.  Without these
# the client only sees a bare 500 and cannot tell what was wrong.
@app.exception_handler(IntegrityError)
async def integrity_error_handler(
    request: Request,
    exc: IntegrityError,
) -> JSONResponse:

    logger.warning("Integrity error on %s %s: %s", request.method, request.url.path, exc.orig)

    message = str(exc.orig).lower()

    if "foreign key" in message or "foreignkeyviolation" in message:
        detail = "This record is linked to other records, or refers to one that does not exist."
    elif "not-null" in message or "notnullviolation" in message:
        detail = "A required value is missing."
    else:
        detail = "A record with these details already exists."

    return JSONResponse(
        status_code=409,
        content={"detail": detail},
    )


@app.exception_handler(DBAPIError)
async def database_error_handler(
    request: Request,
    exc: DBAPIError,
) -> JSONResponse:

    logger.exception("Database error on %s %s", request.method, request.url.path)

    # asyncpg raises DataError for values the column cannot hold (number out
    # of range, text too long, invalid characters) - that is bad input.
    driver_error = getattr(exc.orig, "__cause__", None)

    if isinstance(exc, DataError) or isinstance(driver_error, asyncpg.DataError):
        return JSONResponse(
            status_code=400,
            content={"detail": "One of the values sent is invalid or too long."},
        )

    return JSONResponse(
        status_code=500,
        content={"detail": "Something went wrong while saving. Please try again."},
    )


@app.middleware("http")
async def storage_security_headers(request: Request, call_next):
    response = await call_next(request)

    # Uploaded files must be shown as what they claim to be, never sniffed
    # into HTML/script by the browser.
    if request.url.path.startswith("/storage/"):
        response.headers["X-Content-Type-Options"] = "nosniff"

    return response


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