# ============================================================================
# Course: Multimedia Systems & Programming
# Backend: FastAPI Main Application (serves the API and the frontend)
# Instructor: Eng. Muhammad Ali Abdul Kareem - Sinai University
#
# Run from the project root:
#     uvicorn main:app --app-dir processing/backend --port 8000
# or:
#     python processing/backend/main.py
# Then open http://localhost:8000
# ============================================================================

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

import image_store
from section01_router import router as section01_router
from section02_router import router as section02_router
from studio_router import router as studio_router
from section03_router import router as section03_router
from section04_router import router as section04_router
from section05_router import router as section05_router
from section06_router import router as section06_router
from section07_router import router as section07_router

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
FRONTEND_DIR = os.path.join(ROOT, "frontend")
OUTPUTS_DIR = os.path.join(ROOT, "outputs")

app = FastAPI(
    title="Multimedia Lab - FastAPI Processing Backend",
    description="Educational REST API for Multimedia Systems & Programming at Sinai University",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(image_store.router)
app.include_router(studio_router)
app.include_router(section01_router)
app.include_router(section02_router)
app.include_router(section03_router)
app.include_router(section04_router)
app.include_router(section05_router)
app.include_router(section06_router)
app.include_router(section07_router)

os.makedirs(OUTPUTS_DIR, exist_ok=True)
app.mount("/outputs", StaticFiles(directory=OUTPUTS_DIR), name="outputs")


@app.get("/api")
async def api_root():
    return {
        "project": "Multimedia Lab API",
        "institution": "Sinai University",
        "endpoints": {
            "health": "/api/health",
            "upload_image": "/api/image/upload",
            "studio": "/api/studio/process",
            "signal": "/api/section01/signal",
            "wav": "/api/section01/wav",
            "image_view": "/api/section02/view",
            "histogram": "/api/section03/histogram",
            "analyze": "/api/section03/analyze",
            "mask": "/api/section03/mask",
            "verify_tasks": "/api/section03/verify-tasks",
            "color_convert": "/api/section04/convert",
            "color_benchmarks": "/api/section04/benchmarks",
            "quantize": "/api/section05/quantize",
            "dct": "/api/section06/dct",
            "dwt": "/api/section07/dwt",
        },
    }


@app.api_route("/api/health", methods=["GET", "HEAD"])
async def health_check():
    return {"status": "online", "sections": ["section-01", "section-02", "section-03", "section-04", "section-05", "section-06", "section-07"]}


@app.get("/")
async def index():
    return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))


# The frontend (HTML/CSS/JS/assets) is served from the same origin as the API.
app.mount("/", StaticFiles(directory=FRONTEND_DIR), name="frontend")


if __name__ == "__main__":
    import uvicorn
    # Locally: 127.0.0.1:8000. On a host (Render, Docker, ...) the platform sets PORT,
    # so listen on all interfaces there. HOST can override both.
    port = int(os.environ.get("PORT", "8000"))
    host = os.environ.get("HOST", "0.0.0.0" if "PORT" in os.environ else "127.0.0.1")
    uvicorn.run(app, host=host, port=port)
