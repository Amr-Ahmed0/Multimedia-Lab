# ============================================================================
# Course: Multimedia Systems & Programming
# Session: 04 - Color Models (CMY & CMYK) - Processing Core Engine
# Instructor: Eng. Muhammad Ali Abdul Kareem - Sinai University
# ============================================================================

import cv2
import numpy as np

EPS = 1e-10


def synthetic_image():
    """300x300 BGR test image: red, green, blue, yellow quadrants + white circle."""
    img = np.zeros((300, 300, 3), dtype=np.uint8)
    img[:150, :150] = [0, 0, 255]
    img[:150, 150:] = [0, 255, 0]
    img[150:, :150] = [255, 0, 0]
    img[150:, 150:] = [0, 255, 255]
    cv2.circle(img, (150, 150), 45, [255, 255, 255], -1)
    return img


def decode_image(image_bytes=None):
    """Decode uploaded bytes to a BGR image; None -> synthetic test image."""
    if image_bytes is None:
        return synthetic_image()
    arr = np.frombuffer(image_bytes, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Could not decode image bytes")
    return img


def bgr_to_cmy(bgr):
    """CMY = 1 - RGB. Returns uint8 (H, W, 3) in C, M, Y order."""
    b, g, r = cv2.split(bgr / 255.0)
    cmy = cv2.merge([1.0 - r, 1.0 - g, 1.0 - b])
    return np.round(cmy * 255.0).astype(np.uint8)


def bgr_to_cmyk(bgr):
    """Returns float arrays (c, m, y, k) in [0, 1]. K = 1 - max(R, G, B)."""
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB) / 255.0
    r, g, b = cv2.split(rgb)
    k = 1.0 - np.maximum(np.maximum(r, g), b)
    d = 1.0 - k + EPS
    return (1.0 - r - k) / d, (1.0 - g - k) / d, (1.0 - b - k) / d, k


def cmyk_to_rgb(c, m, y, k):
    """Reconstruct uint8 RGB: 255 * (1 - C) * (1 - K)."""
    cmy = np.stack([c, m, y], axis=-1)
    rgb = 255.0 * (1.0 - cmy) * (1.0 - k[..., None])
    return np.clip(np.round(rgb), 0, 255).astype(np.uint8)


def rgb_to_cmyk(r, g, b):
    """Single-pixel converter (inputs 0-255, outputs 0.0-1.0), as in the student task."""
    rn, gn, bn = r / 255.0, g / 255.0, b / 255.0
    k = 1.0 - max(rn, gn, bn)
    d = 1.0 - k + EPS
    return (1.0 - rn - k) / d, (1.0 - gn - k) / d, (1.0 - bn - k) / d, k


BENCHMARK_COLORS = [
    ("Pure White", (255, 255, 255)),
    ("Pure Black", (0, 0, 0)),
    ("Pure Red", (255, 0, 0)),
    ("Pure Green", (0, 255, 0)),
    ("Pure Blue", (0, 0, 255)),
    ("Yellow", (255, 255, 0)),
]


def run_benchmarks():
    rows = []
    for name, (r, g, b) in BENCHMARK_COLORS:
        c, m, y, k = rgb_to_cmyk(r, g, b)
        rows.append({"name": name, "rgb": [r, g, b],
                     "cmyk": [round(float(v), 4) for v in (c, m, y, k)]})
    return rows
