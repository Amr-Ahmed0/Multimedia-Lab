# ============================================================================
# Course: Multimedia Systems & Programming
# Session: 04 - Color Models: CMY & CMYK with Python & OpenCV
# Instructor: Eng. Muhammad Ali Abdul Kareem - Sinai University
# ============================================================================
# This file is the lecture code (session06_color_models.py) itself: the same
# subtractive formulas, the same cv2.split / cv2.merge lines, the same eps
# guard, the same single-pixel rgb_to_cmyk task. Each step is wrapped in one
# small function so the web page can call it. plt.show() cannot run on a
# server, so the page draws the four ink separations in the browser.
# ============================================================================

import cv2
import numpy as np


# ============================================================================
# 1. READ IMAGE (the lecture's synthetic fallback when no photo is found)
# ============================================================================
def synthetic_image():
    bgr_image = np.zeros((300, 300, 3), dtype=np.uint8)
    bgr_image[:150, :150] = [0, 0, 255]     # Red (OpenCV BGR order)
    bgr_image[:150, 150:] = [0, 255, 0]     # Green
    bgr_image[150:, :150] = [255, 0, 0]     # Blue
    bgr_image[150:, 150:] = [0, 255, 255]   # Yellow
    cv2.circle(bgr_image, (150, 150), 45, [255, 255, 255], -1)  # White center circle
    return bgr_image


def decode_image(image_bytes=None):
    """cv2.imread like the lecture; uploaded bytes, or the synthetic image."""
    if image_bytes is None:
        return synthetic_image()
    bgr_image = cv2.imdecode(np.frombuffer(image_bytes, np.uint8), cv2.IMREAD_COLOR)
    if bgr_image is None:
        raise ValueError("Could not decode image bytes")
    return bgr_image


# ============================================================================
# 2. CMY COLOR MODEL (SUBTRACTIVE MODEL - 3 CHANNELS)
# ============================================================================
def bgr_to_cmy(bgr_image):
    bgr_normalized = bgr_image / 255.0
    B, G, R = cv2.split(bgr_normalized)

    C = 1.0 - R     # Cyan absorbs Red
    M = 1.0 - G     # Magenta absorbs Green
    Y = 1.0 - B     # Yellow absorbs Blue

    cmy_image = cv2.merge([C, M, Y])
    cmy_uint8 = np.round(cmy_image * 255.0).astype(np.uint8)
    return cmy_uint8


# ============================================================================
# 3. CMYK COLOR MODEL (PRINTING MODEL - 4 CHANNELS)
# ============================================================================
def bgr_to_cmyk(bgr_image):
    rgb_image = cv2.cvtColor(bgr_image, cv2.COLOR_BGR2RGB)
    rgb_normalized = rgb_image / 255.0
    r, g, b = cv2.split(rgb_normalized)

    # K = 1 - max(R, G, B)
    k = 1.0 - np.maximum(np.maximum(r, g), b)

    # C = (1 - R - K) / (1 - K), with an epsilon guard for pure black (1 - K = 0)
    eps = 1e-10
    c = (1.0 - r - k) / (1.0 - k + eps)
    m = (1.0 - g - k) / (1.0 - k + eps)
    y = (1.0 - b - k) / (1.0 - k + eps)
    return c, m, y, k


def cmyk_to_rgb(c, m, y, k):
    """Reconstructed RGB = 255 * (1 - C) * (1 - K)"""
    cmyk_image = cv2.merge([c, m, y, k])
    reconstructed_rgb = 255.0 * (1.0 - cmyk_image[..., :3]) * (1.0 - cmyk_image[..., 3:])
    return np.round(reconstructed_rgb).astype(np.uint8)


def cmyk_4channel_preview(c, m, y, k):
    """CMYK image as matplotlib shows the 4-channel array: plt.imshow reads
    it as RGBA, so K becomes the alpha (transparency) over a white
    background. Result = (C, M, Y) * K + (1 - K) on white.

    This is the "CMYK Image (4-Channel Preview)" figure of the lecture
    script (session06_color_models.py, Section 4) — the pale, washed-out
    look the doctor expects — NOT reflected light and NOT the ink-amount
    view. The photo-accurate reconstruction is cmyk_to_rgb (card 3).
    """
    cmy = cv2.merge([c, m, y])
    preview = cmy * k[..., None] + (1.0 - k)[..., None]
    return np.round(preview * 255.0).astype(np.uint8)


# ============================================================================
# 4. STUDENT PRACTICE TASK: SINGLE-PIXEL CMYK CONVERTER
# ============================================================================
def rgb_to_cmyk(r, g, b):
    # Normalize inputs to 0.0 - 1.0
    rn, gn, bn = r / 255.0, g / 255.0, b / 255.0

    # Calculate K (Black)
    k_val = 1.0 - max(rn, gn, bn)

    # Denominator with epsilon guard for black pixels (k_val = 1.0)
    denominator = 1.0 - k_val + 1e-10

    # Calculate C, M, Y
    c_val = (1.0 - rn - k_val) / denominator
    m_val = (1.0 - gn - k_val) / denominator
    y_val = (1.0 - bn - k_val) / denominator
    return c_val, m_val, y_val, k_val


# Test with standard benchmark colors
test_colors = [
    ("Pure White", (255, 255, 255)),
    ("Pure Black", (0, 0, 0)),
    ("Pure Red",   (255, 0, 0)),
    ("Pure Green", (0, 255, 0)),
    ("Pure Blue",  (0, 0, 255)),
    ("Yellow",     (255, 255, 0)),
]


def run_benchmarks():
    rows = []
    for name, (cr, cg, cb) in test_colors:
        c_out, m_out, y_out, k_out = rgb_to_cmyk(cr, cg, cb)
        rows.append({"name": name, "rgb": [cr, cg, cb],
                     "cmyk": [round(float(v), 4) for v in (c_out, m_out, y_out, k_out)]})
    return rows