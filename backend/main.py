import sqlite3
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from database import init_db
from routes import health, network, prediction, sync, tasks


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite tables when the server starts."""
    init_db()
    yield


app = FastAPI(
    title="WebPulse API",
    description="Backend API for SNH-WD-04 Predictive Network-Aware Application",
    version="1.0.0",
    lifespan=lifespan,
)

# Allow local React dev server (Vite) to call the API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    """Return clean, readable validation error details."""
    return JSONResponse(
        status_code=422,
        content={
            "error": "Validation Error",
            "details": jsonable_encoder(exc.errors()),
        },
    )


@app.exception_handler(sqlite3.Error)
async def sqlite_exception_handler(_request: Request, exc: sqlite3.Error):
    """Handle unexpected SQLite errors gracefully."""
    return JSONResponse(
        status_code=500,
        content={
            "error": "Database Error",
            "message": str(exc),
        },
    )


app.include_router(health.router)
app.include_router(network.router)
app.include_router(prediction.router)
app.include_router(tasks.router)
app.include_router(sync.router)


@app.get("/")
def root():
    return {"app": "WebPulse", "status": "running", "docs": "/docs"}
