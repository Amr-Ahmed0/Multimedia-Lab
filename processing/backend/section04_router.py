# ============================================================================
# Course: Multimedia Systems & Programming
# Backend: Section 04 - Color Models (CMY & CMYK) FastAPI Router
# ============================================================================

import base64
import os
import sys
from typing import Optional

import cv2
import numpy as np
from fastapi import APIRouter, File, HTTPException, UploadFile

SECTION04_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "section-04"))
if SECTION04_DIR not in sys.path:
    sys.path.insert(0, SECTION04_DIR)

from section04_engine import (  # noqa: E402
    decode_image, bgr_to_cmy, bgr_to_cmyk, cmyk_to_rgb, cmyk_4channel_preview, run_benchmarks
)

router = APIRouter(prefix="/api/section04", tags=["Section 04 - Color Models"])


def _png_data_uri(rgb_or_gray):
    arr = rgb_or_gray
    if arr.ndim == 3:
        arr = cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)
    ok, buf = cv2.imencode(".png", arr)
    if not ok:
        raise ValueError("PNG encoding failed")
    return "data:image/png;base64," + base64.b64encode(buf.tobytes()).decode()


def _ink_to_png(channel):
    """Darker = more ink (gray_r), like the Matplotlib figure in the script."""
    return _png_data_uri(np.round((1.0 - np.clip(channel, 0, 1)) * 255).astype(np.uint8))


@router.get("/benchmarks")
async def benchmarks():
    return {"success": True, "colors": run_benchmarks()}


@router.post("/convert")
async def convert(file: Optional[UploadFile] = File(None)):
    """CMY image, 4 CMYK ink separations and the reconstructed RGB, as PNG data URIs."""
    try:
        data = await file.read() if file else None
        bgr = decode_image(data or None)
        c, m, y, k = bgr_to_cmyk(bgr)
        return {
            "success": True,
            "shape": list(bgr.shape),
            "original": _png_data_uri(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)),
            "cmy": _png_data_uri(bgr_to_cmy(bgr)),
            "separations": {"c": _ink_to_png(c), "m": _ink_to_png(m),
                            "y": _ink_to_png(y), "k": _ink_to_png(k)},
            "reconstructed": _png_data_uri(cmyk_to_rgb(c, m, y, k)),
            "ink_coverage": {n: round(float(ch.mean()) * 100, 2)
                             for n, ch in zip("cmyk", (c, m, y, k))},
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ---- image_id based endpoints used by the web page ----
import image_store  # noqa: E402
from fastapi import Form  # noqa: E402
from section04_engine import rgb_to_cmyk  # noqa: E402


@router.post("/analyze")
async def analyze(image_id: str = Form(...)):
    """Everything Session 04 shows for one image: CMY, ink plates, composite, errors."""
    bgr = image_store.get(image_id)
    c, m, y, k = bgr_to_cmyk(bgr)
    cmy = bgr_to_cmy(bgr)
    rec = cmyk_to_rgb(c, m, y, k)
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    max_err = int(np.abs(rgb.astype(int) - rec.astype(int)).max())
    return {
        "success": True,
        "shape": list(bgr.shape),
        "original": image_store.png_uri(bgr),
        "cmy": image_store.png_uri(cv2.cvtColor(cmy, cv2.COLOR_RGB2BGR)),
        "composite": image_store.png_uri(cv2.cvtColor(cmyk_4channel_preview(c, m, y, k), cv2.COLOR_RGB2BGR)),
        "plates": {n: image_store.png_uri(np.round((1.0 - np.clip(ch, 0, 1)) * 255).astype(np.uint8))
                   for n, ch in zip("cmyk", (c, m, y, k))},
        "avg": {"c": round(float(cmy[..., 0].mean()) / 255 * 100, 1),
                "m": round(float(cmy[..., 1].mean()) / 255 * 100, 1),
                "y": round(float(cmy[..., 2].mean()) / 255 * 100, 1),
                "k": round(float(k.mean()) * 100, 1)},
        "max_error": max_err,
    }


@router.get("/pixel")
async def pixel(r: int, g: int, b: int):
    if not all(0 <= v <= 255 for v in (r, g, b)):
        raise HTTPException(status_code=400, detail="r, g and b must be 0 to 255")
    c, m, y, k = (min(1.0, max(0.0, float(v))) for v in rgb_to_cmyk(r, g, b))
    return {"success": True, "c": c, "m": m, "y": y, "k": k}