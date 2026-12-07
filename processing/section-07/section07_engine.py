# ============================================================================
# Course: Multimedia Systems & Programming
# Session: 07 - Wavelet Transform with Python, PyWavelets & OpenCV
# Instructor: Eng. Muhammad Ali Abdul Kareem — Sinai University
# ============================================================================
# This file is the lecture code (session09_wavelet_transform.py) itself: dwt2 /
# idwt2 for one level, wavedec2 / waverec2 for three levels, the four sub-bands
# and the 2x2 Haar student task. Each step is wrapped in one small function so
# the web page can call it. plt.show() cannot run on a server, so the page draws
# the sub-bands in the browser.
# ============================================================================

import cv2
import numpy as np
import pywt

WAVELETS = ("haar", "db2", "db5", "sym4", "coif1", "bior2.2")


# ============================================================================
# 1. LOAD IMAGE (GRAYSCALE) - the lecture's synthetic fallback
# ============================================================================
def synthetic_gray():
    x = np.linspace(0, 255, 256, dtype=np.uint8)
    y = np.linspace(0, 255, 256, dtype=np.uint8)
    xv, yv = np.meshgrid(x, y)
    image = ((xv // 2) + (yv // 2)).astype(np.uint8)
    cv2.rectangle(image, (40, 40), (140, 140), 240, 4)
    cv2.circle(image, (180, 170), 45, 30, -1)
    return image


def check_wavelet(wavelet):
    if wavelet not in pywt.wavelist(kind="discrete"):
        raise ValueError(f"unknown wavelet: {wavelet}")


# ============================================================================
# 2. SINGLE-LEVEL 2D DWT & INVERSE DWT (dwt2 / idwt2)
# ============================================================================
def dwt_single(image, wavelet="db5"):
    check_wavelet(wavelet)
    c = pywt.dwt2(image, wavelet)
    cA = c[0]
    (cH, cV, cD) = c[1]
    image_rec = pywt.idwt2(c, wavelet)
    return (cA, cH, cV, cD), image_rec[:image.shape[0], :image.shape[1]]


# ============================================================================
# 3. MULTI-LEVEL 2D DWT & RECONSTRUCTION (wavedec2 / waverec2)
#    The page adds a threshold slider: detail coefficients below it are zeroed.
# ============================================================================
def decompose(image, wavelet="db5", level=3, threshold=0.0):
    check_wavelet(wavelet)
    max_level = pywt.dwtn_max_level(image.shape, wavelet)
    if not 1 <= level <= max(max_level, 1):
        raise ValueError(f"level must be between 1 and {max(max_level, 1)} for this image")

    coeffs = pywt.wavedec2(image.astype(np.float64), wavelet, level=level)

    kept = [coeffs[0]]
    total = zeros = 0
    for detail in coeffs[1:]:
        bands = []
        for band in detail:
            b = band.copy()
            b[np.abs(b) < threshold] = 0
            zeros += int(np.sum(b == 0))
            total += b.size
            bands.append(b)
        kept.append(tuple(bands))

    reconstructed = pywt.waverec2(kept, wavelet)[:image.shape[0], :image.shape[1]]
    reconstructed = np.clip(reconstructed, 0, 255).astype(np.uint8)

    cA3 = coeffs[0]
    (cH3, cV3, cD3) = coeffs[1]
    mse = float(np.mean((image.astype(np.float64) - reconstructed.astype(np.float64)) ** 2))
    return {"bands": (cA3, cH3, cV3, cD3), "reconstructed": reconstructed,
            "psnr": 99.0 if mse == 0 else round(10 * np.log10(255.0 ** 2 / mse), 2),
            "zero_percent": round(100.0 * zeros / total, 2) if total else 0.0,
            "max_level": max_level}


def band_to_uint8(band):
    """Scale one sub-band to 0-255 so the browser can draw it (page helper)."""
    b = np.abs(band) if band.min() < 0 else band
    b = b - b.min()
    return np.uint8(255 * b / (b.max() or 1))


# ============================================================================
# 4. STUDENT TASK: 2x2 BLOCK WITH HAAR WAVELET
# ============================================================================
def student_blocks():
    results = {}
    for name, block in (("[[1,2],[3,4]]", [[1, 2], [3, 4]]), ("[[9,9],[0,0]]", [[9, 9], [0, 0]])):
        b_cA, (b_cH, b_cV, b_cD) = pywt.dwt2(np.array(block), "haar")
        results[name] = {"cA": b_cA.tolist(), "cH": b_cH.tolist(),
                         "cV": b_cV.tolist(), "cD": b_cD.tolist()}
    return results
