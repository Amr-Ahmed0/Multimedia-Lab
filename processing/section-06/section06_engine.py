# ============================================================================
# Course: Multimedia Systems & Programming
# Session: 06 - DCT and IDCT with Python, NumPy and OpenCV
# Instructor: Eng. Muhammad Ali Abdul Kareem — Sinai University
# ============================================================================
# This file is the lecture code (session08_dct_idct.py) itself: crop to a
# multiple of 8, shift by -128, cv2.dct on every 8x8 block, threshold the small
# coefficients, cv2.idct back. Each step is wrapped in one small function so the
# web page can call it. plt.show() cannot run on a server, so the page draws the
# three images in the browser.
# ============================================================================

import cv2
import numpy as np

BLOCK = 8


# ============================================================================
# 1. LOAD, CROP TO A MULTIPLE OF 8, SHIFT
# ============================================================================
def synthetic_gray():
    """The lecture's fallback image when no photo is next to the script."""
    image = np.tile(np.linspace(0, 255, 256).astype(np.uint8), (256, 1))
    cv2.circle(image, (128, 128), 60, 40, -1)
    return image


def crop_to_blocks(image):
    h, w = image.shape
    h, w = h - h % BLOCK, w - w % BLOCK
    if h == 0 or w == 0:
        raise ValueError("image must be at least 8x8")
    return image[:h, :w]


# ============================================================================
# 2. DCT ON EVERY 8x8 BLOCK
# ============================================================================
def block_dct(image):
    shifted = np.float32(image) - 128
    h, w = shifted.shape
    dct = np.zeros_like(shifted)
    for i in range(0, h, BLOCK):
        for j in range(0, w, BLOCK):
            dct[i:i + BLOCK, j:j + BLOCK] = cv2.dct(shifted[i:i + BLOCK, j:j + BLOCK])
    return dct


# ============================================================================
# 3. THRESHOLDING: KILL THE SMALL COEFFICIENTS
# ============================================================================
def threshold_coeffs(dct, T=10):
    dct_small = dct.copy()
    dct_small[np.abs(dct_small) < T] = 0
    return dct_small


# ============================================================================
# 4. IDCT ON EVERY 8x8 BLOCK, THEN SHIFT BACK
# ============================================================================
def block_idct(dct_small):
    h, w = dct_small.shape
    rec = np.zeros_like(dct_small)
    for i in range(0, h, BLOCK):
        for j in range(0, w, BLOCK):
            rec[i:i + BLOCK, j:j + BLOCK] = cv2.idct(dct_small[i:i + BLOCK, j:j + BLOCK])
    rec = np.clip(rec + 128, 0, 255).astype(np.uint8)
    return rec


# ============================================================================
# 5. THE WHOLE PIPELINE FOR THE PAGE
# ============================================================================
def psnr(a, b):
    """Image quality in dB - a page number, not part of the lecture."""
    mse = float(np.mean((a.astype(np.float64) - b.astype(np.float64)) ** 2))
    return 99.0 if mse == 0 else round(10 * np.log10(255.0 ** 2 / mse), 2)


def compress(image, T=10):
    image = crop_to_blocks(image)
    dct = block_dct(image)
    dct_small = threshold_coeffs(dct, T)
    rec = block_idct(dct_small)
    zeros_before = int(np.sum(dct == 0))
    zeros_after = int(np.sum(dct_small == 0))
    return {"gray": image, "dct": dct, "dct_small": dct_small, "reconstructed": rec,
            "zeros_before": zeros_before, "zeros_after": zeros_after,
            "zero_percent": round(100.0 * zeros_after / dct_small.size, 2),
            "psnr": psnr(image, rec)}


def log_spectrum(coeffs):
    """log(|DCT| + 1) scaled to uint8 - the page's DCT (log) picture."""
    s = np.log(np.abs(coeffs) + 1)
    return np.uint8(255 * s / (s.max() or 1))
