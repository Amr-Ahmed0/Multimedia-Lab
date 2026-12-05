"""Shared helpers for the section 05-07 routers."""
import base64

import cv2
import numpy as np

MAX_SIDE = 640


def decode_upload(data, gray=False, fallback=None):
    """Decode uploaded bytes (or use fallback array when data is empty).
    Large images are shrunk so the browser demo stays fast."""
    if not data:
        img = fallback
    else:
        img = cv2.imdecode(np.frombuffer(data, np.uint8),
                           cv2.IMREAD_GRAYSCALE if gray else cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("Could not decode image bytes")
        if not gray:
            img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    h, w = img.shape[:2]
    scale = MAX_SIDE / max(h, w)
    if scale < 1:
        img = cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
    return img


def png_uri(arr):
    """uint8 gray (H,W) or RGB (H,W,3) -> PNG data URI."""
    if arr.ndim == 3:
        arr = cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)
    ok, buf = cv2.imencode(".png", arr)
    if not ok:
        raise ValueError("PNG encoding failed")
    return "data:image/png;base64," + base64.b64encode(buf.tobytes()).decode()
