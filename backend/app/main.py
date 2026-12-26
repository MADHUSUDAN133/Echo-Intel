"""FastAPI entrypoint for ECHOINTEL Autonomous Multimodal Disinformation Intelligence."""

from __future__ import annotations

import sys
import time
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

# Ensure repo root (containing simulator/ and benchmark/) is importable when running from backend/
REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from app.api.routes import benchmarks, feeds, incidents, investigations, review, system
from app.core.config import settings
from app.database.init_db import init_db


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings.ensure_directories()
    init_db()
    yield


app = FastAPI(
    title="ECHOINTEL API",
    description="Autonomous Multimodal Intelligence System for Reconstructing Evolving Disinformation Campaigns (MOSAIC)",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_process_time_header(request, call_next):
    started = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = round((time.perf_counter() - started) * 1000.0, 2)
    response.headers["X-Process-Time-Ms"] = str(elapsed_ms)
    return response

app.include_router(feeds.router, prefix=settings.api_prefix)
app.include_router(investigations.router, prefix=settings.api_prefix)
app.include_router(incidents.router, prefix=settings.api_prefix)
app.include_router(review.router, prefix=settings.api_prefix)
app.include_router(system.router, prefix=settings.api_prefix)
app.include_router(benchmarks.router, prefix=settings.api_prefix)

if settings.media_storage_dir.exists():
    app.mount("/media", StaticFiles(directory=str(settings.media_storage_dir)), name="media")


@app.get("/")
def root():
    return {
        "service": "ECHOINTEL API",
        "status": "running",
        "frontend_url": "http://localhost:5173/",
        "console_url": "http://localhost:5173/console",
        "api_docs_url": "http://127.0.0.1:8000/docs",
        "health_url": "http://127.0.0.1:8000/api/health",
    }
