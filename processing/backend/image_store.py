"""In-memory image store shared by Sessions 02-04 and the Image Studio.

The browser uploads an image once and gets an id. Every later request sends only
the id, so slider moves do not re-upload the picture. Images stay on the server
(newest 24 are kept)."""
import base64
import os
import uuid
from collections import OrderedDict

import cv2
import numpy as np

from fastapi import APIRouter, File, HTTPException, UploadFile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SAMPLE_PATH = os.path.join(ROOT, "frontend", "assets", "images", "hero_landscape.jpg")
# Limits can be lowered on small free hosts through environment variables.
MAX_STORED = int(os.environ.get("MAX_STORED", "24"))
MAX_PIXELS = int(os.environ.get("MAX_PIXELS", "40000000"))
DISPLAY_MAX_SIDE = 1000

_store = OrderedDict()


def synthetic_image():
    """300x300 BGR test image: red, green, blue, yellow quadrants + white circle."""
    img = np.zeros((300, 300, 3), dtype=np.uint8)
    img[:150, :150] = [0, 0, 255]
    img[:150, 150:] = [0, 255, 0]
    img[150:, :150] = [255, 0, 0]
    img[150:, 150:] = [0, 255, 255]
    cv2.circle(img, (150, 150), 45, [255, 255, 255], -1)
    return img


def decode_bytes(data):
    img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Could not decode the image. Use PNG, JPG or WebP.")
    if img.shape[0] * img.shape[1] > MAX_PIXELS:
        raise ValueError(f"Image is too large (over {MAX_PIXELS / 1e6:.1f} megapixels). Use a smaller image.")
    return img


def put(img):
    key = uuid.uuid4().hex[:12]
    _store[key] = img
    while len(_store) > MAX_STORED:
        _store.popitem(last=False)
    return key


def get(image_id):
    """Return the BGR image for an id ('sample' and 'synthetic' are built in)."""
    if image_id == "synthetic":
        return synthetic_image()
    if image_id == "sample":
        if "sample" not in _store:
            img = cv2.imread(SAMPLE_PATH, cv2.IMREAD_COLOR)
            if img is None:
                raise HTTPException(status_code=404, detail="Sample image is missing on the server")
            _store["sample"] = img
        return _store["sample"]
    img = _store.get(image_id)
    if img is None:
        raise HTTPException(status_code=404, detail="Image not found on the server. Upload it again.")
    return img


def png_uri(arr, max_side=DISPLAY_MAX_SIDE):
    """BGR (H,W,3) or gray (H,W) -> PNG data URI. Large images are shrunk for display only."""
    h, w = arr.shape[:2]
    scale = max_side / max(h, w)
    if max_side and scale < 1:
        arr = cv2.resize(arr, (max(1, int(w * scale)), max(1, int(h * scale))), interpolation=cv2.INTER_AREA)
    ok, buf = cv2.imencode(".png", arr)
    if not ok:
        raise ValueError("PNG encoding failed")
    return "data:image/png;base64," + base64.b64encode(buf.tobytes()).decode()


router = APIRouter(prefix="/api/image", tags=["Image store"])


@router.post("/upload")
async def upload(file: UploadFile = File(...)):
    try:
        img = decode_bytes(await file.read())
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return {"success": True, "image_id": put(img), "height": img.shape[0], "width": img.shape[1]}


@router.get("/builtin/{name}")
async def builtin(name: str):
    if name not in ("sample", "synthetic"):
        raise HTTPException(status_code=404, detail="Unknown built-in image")
    img = get(name)
    return {"success": True, "image_id": name, "height": img.shape[0], "width": img.shape[1],
            "preview": png_uri(img)}
