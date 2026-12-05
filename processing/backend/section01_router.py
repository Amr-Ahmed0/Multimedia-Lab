# Backend: Section 01 - Digital Sound router (all math in section01_engine.py)
import os
import sys

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response

SECTION01_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "section-01"))
if SECTION01_DIR not in sys.path:
    sys.path.insert(0, SECTION01_DIR)

from section01_engine import full_signal, make_wav, exercises  # noqa: E402

router = APIRouter(prefix="/api/section01", tags=["Section 01 - Digital Sound"])


@router.get("/signal")
async def signal(freq: int = 5, duration: float = 1.0, gain: float = 2.0, fs: int = 25, bits: int = 3):
    try:
        return {"success": True, **full_signal(freq, duration, gain, fs, bits)}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/wav")
async def wav(freq: int = 5, gain: float = 1.0, seconds: float = 2.0):
    if not (1 <= freq <= 2000) or not (0 <= gain <= 10) or not (0.2 <= seconds <= 5):
        raise HTTPException(status_code=400, detail="freq, gain or seconds out of range")
    return Response(content=make_wav(freq, gain, seconds), media_type="audio/wav",
                    headers={"Cache-Control": "no-store"})


@router.get("/exercises")
async def exercises_route():
    return {"success": True, **exercises()}
