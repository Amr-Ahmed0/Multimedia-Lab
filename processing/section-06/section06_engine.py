# ============================================================================
# Course: Multimedia Systems & Programming
# Session: 06 - DCT and IDCT (Week 8 of the course site)
# Processing core: 8x8 block DCT, coefficient thresholding, IDCT.
# ============================================================================

import cv2
import numpy as np

BLOCK = 8


def synthetic_gray():
    x = np.linspace(0, 255, 256, dtype=np.uint8)
    img = ((x[None, :] // 2) + (x[:, None] // 2)).astype(np.uint8)
    cv2.rectangle(img, (40, 40), (140, 140), 240, 4)
    cv2.circle(img, (180, 170), 45, 30, -1)
    return img


def crop_to_blocks(gray):
    h, w = gray.shape
    h, w = h - h % BLOCK, w - w % BLOCK
    if h == 0 or w == 0:
        raise ValueError("image must be at least 8x8")
    return gray[:h, :w]


def block_dct(gray):
    """Shift by -128 and run cv2.dct on every 8x8 block. Returns float32 coefficients."""
    shifted = np.float32(gray) - 128
    out = np.zeros_like(shifted)
    for i in range(0, shifted.shape[0], BLOCK):
        for j in range(0, shifted.shape[1], BLOCK):
            out[i:i + BLOCK, j:j + BLOCK] = cv2.dct(shifted[i:i + BLOCK, j:j + BLOCK])
    return out


def block_idct(coeffs):
    out = np.zeros_like(coeffs)
    for i in range(0, coeffs.shape[0], BLOCK):
        for j in range(0, coeffs.shape[1], BLOCK):
            out[i:i + BLOCK, j:j + BLOCK] = cv2.idct(coeffs[i:i + BLOCK, j:j + BLOCK])
    return np.clip(out + 128, 0, 255).astype(np.uint8)


def threshold_coeffs(coeffs, T):
    out = coeffs.copy()
    out[np.abs(out) < T] = 0
    return out


def psnr(a, b):
    mse = float(np.mean((a.astype(np.float64) - b.astype(np.float64)) ** 2))
    return 99.0 if mse == 0 else round(10 * np.log10(255.0 ** 2 / mse), 2)


def compress(gray, T=10):
    """Full lecture pipeline. Returns dict with the images and statistics."""
    gray = crop_to_blocks(gray)
    dct = block_dct(gray)
    small = threshold_coeffs(dct, T)
    rec = block_idct(small)
    zeros_before, zeros_after = int(np.sum(dct == 0)), int(np.sum(small == 0))
    return {
        "gray": gray, "dct": dct, "dct_small": small, "reconstructed": rec,
        "zeros_before": zeros_before, "zeros_after": zeros_after,
        "zero_percent": round(100.0 * zeros_after / small.size, 2),
        "psnr": psnr(gray, rec),
    }


def log_spectrum(coeffs):
    """log(|DCT|+1) scaled to uint8 for display."""
    s = np.log(np.abs(coeffs) + 1)
    return np.uint8(255 * s / (s.max() or 1))
