# Backend: Section 02 - Digital Images router (math in section02_engine.py)
import base64
import os
import sys

from fastapi import APIRouter, Form, HTTPException

SECTION02_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "section-02"))
if SECTION02_DIR not in sys.path:
    sys.path.insert(0, SECTION02_DIR)

import image_store  # noqa: E402
from image_store import png_uri  # noqa: E402
import section02_engine as eng  # noqa: E402

router = APIRouter(prefix="/api/section02", tags=["Section 02 - Digital Images"])


@router.post("/view")
async def view(image_id: str = Form(...), view: str = Form(...),
               x: int = Form(0), y: int = Form(0), channel: str = Form("all"),
               threshold: int = Form(127), width: int = Form(300), height: int = Form(300),
               angle: int = Form(0), figure_type: str = Form("binary"), colormap: str = Form("gray"),
               color_order: str = Form("RGB"), axis_visible: bool = Form(False)):
    """One endpoint for the six concept cards: matrix, gray, binary, resize, rotate, mpl."""
    bgr = image_store.get(image_id)
    h, w = bgr.shape[:2]
    try:
        if view == "matrix":
            if channel not in ("all", "r", "g", "b"):
                raise ValueError("channel must be all, r, g or b")
            return {"success": True, "shape": [h, w, 3], "dtype": "uint8",
                    "pixel": eng.pixel_info(bgr, x, y),
                    "image": png_uri(eng.channel_view(bgr, channel))}
        if view == "gray":
            g = eng.to_gray(bgr)
            return {"success": True, "shape": list(g.shape), "pixel": eng.pixel_info(bgr, x, y),
                    "image": png_uri(g)}
        if view == "binary":
            if not 0 <= threshold <= 255:
                raise ValueError("threshold must be 0 to 255")
            bw = eng.binary(bgr, threshold)
            white = int((bw > 0).sum())
            return {"success": True, "threshold": threshold, "white": white,
                    "black": int(bw.size - white), "total": int(bw.size),
                    "image": png_uri(bw)}
        if view == "resize":
            r = eng.resize(bgr, width, height)
            return {"success": True, "shape": list(r.shape), "image": png_uri(r)}
        if view == "rotate":
            r = eng.rotate(bgr, angle)
            return {"success": True, "angle": angle, "shape": list(r.shape),
                    "constant": eng.ROTATION_NAMES[angle], "image": png_uri(r)}
        if view == "mpl":
            data, key = eng.matplotlib_figure(bgr, figure_type, colormap, color_order,
                                              axis_visible, threshold)
            return {"success": True, "explanation": key,
                    "image": "data:image/png;base64," + base64.b64encode(data).decode()}
        raise ValueError("Unknown view")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except KeyError:
        raise HTTPException(status_code=400, detail="Invalid parameter")


@router.post("/tasks")
async def tasks(image_id: str = Form(...)):
    return {"success": True, "tasks": eng.student_tasks(image_store.get(image_id))}
