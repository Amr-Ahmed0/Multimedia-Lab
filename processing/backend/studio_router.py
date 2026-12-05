# Backend: Image Studio (upload one image, apply an operation and live adjustments in Python)
import json

import cv2
import numpy as np
from fastapi import APIRouter, Form, HTTPException

import image_store

router = APIRouter(prefix="/api/studio", tags=["Image Studio"])


def apply_adjustments(img, brightness=0, contrast=0, blur=0):
    """Brightness and contrast as percent (-100..100), blur as Gaussian sigma in pixels."""
    out = img.astype(np.float32)
    if brightness:
        out = out * (1 + brightness / 100.0)
    if contrast:
        out = (out - 127.5) * (1 + contrast / 100.0) + 127.5
    out = np.clip(out, 0, 255).astype(np.uint8)
    if blur and blur > 0:
        out = cv2.GaussianBlur(out, (0, 0), float(blur))
    return out


def apply_operation(img, operation, options):
    if operation in (None, "", "none", "blur", "brightness", "contrast"):
        return img  # these three are applied through the adjustments
    if operation == "grayscale":
        return cv2.cvtColor(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), cv2.COLOR_GRAY2BGR)
    if operation == "resize":
        w, h = int(options.get("width", img.shape[1])), int(options.get("height", img.shape[0]))
        if not (1 <= w <= 8000 and 1 <= h <= 8000):
            raise ValueError("Width and height must be between 1 and 8000 px")
        return cv2.resize(img, (w, h))
    if operation == "rotate":
        angle = int(options.get("angle", 90))
        codes = {90: cv2.ROTATE_90_CLOCKWISE, 180: cv2.ROTATE_180, 270: cv2.ROTATE_90_COUNTERCLOCKWISE}
        if angle not in codes:
            raise ValueError("Angle must be 90, 180 or 270")
        return cv2.rotate(img, codes[angle])
    if operation == "flip":
        return cv2.flip(img, 0 if options.get("direction") == "vertical" else 1)
    if operation == "edges":
        edges = cv2.Canny(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), 100, 200)
        return cv2.cvtColor(edges, cv2.COLOR_GRAY2BGR)
    raise ValueError("Unknown operation")


@router.post("/process")
async def process(image_id: str = Form(...), operation: str = Form("none"),
                  options: str = Form("{}"), adjustments: str = Form("{}")):
    try:
        opts = json.loads(options or "{}")
        adj = json.loads(adjustments or "{}")
        img = image_store.get(image_id)
        out = apply_operation(img, operation, opts)
        out = apply_adjustments(out, float(adj.get("brightness", 0)), float(adj.get("contrast", 0)),
                                float(adj.get("blur", 0)))
        return {"success": True, "shape": list(out.shape),
                "image": image_store.png_uri(out, max_side=0)}
    except (ValueError, json.JSONDecodeError) as e:
        raise HTTPException(status_code=400, detail=str(e))
