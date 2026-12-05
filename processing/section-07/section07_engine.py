# ============================================================================
# Course: Multimedia Systems & Programming
# Session: 07 - Wavelet Transform (Week 9 of the course site)
# Processing core: 2D DWT / inverse DWT with PyWavelets.
# ============================================================================

import numpy as np
import pywt

WAVELETS = ("haar", "db2", "db5", "sym4", "coif1", "bior2.2")


def synthetic_gray():
    import cv2
    x = np.linspace(0, 255, 256, dtype=np.uint8)
    img = ((x[None, :] // 2) + (x[:, None] // 2)).astype(np.uint8)
    cv2.rectangle(img, (40, 40), (140, 140), 240, 4)
    cv2.circle(img, (180, 170), 45, 30, -1)
    return img


def check_wavelet(name):
    if name not in pywt.wavelist(kind="discrete"):
        raise ValueError(f"unknown wavelet: {name}")


def dwt_single(gray, wavelet="db5"):
    """Level-1 dwt2. Returns (cA, cH, cV, cD) and the idwt2 reconstruction."""
    check_wavelet(wavelet)
    cA, (cH, cV, cD) = pywt.dwt2(gray, wavelet)
    rec = pywt.idwt2((cA, (cH, cV, cD)), wavelet)
    return (cA, cH, cV, cD), rec[:gray.shape[0], :gray.shape[1]]


def decompose(gray, wavelet="db5", level=3, threshold=0.0):
    """Multi-level wavedec2, zero detail coefficients below `threshold`, waverec2.

    Returns dict with the last-level bands, the reconstruction, PSNR and the
    percentage of zeroed coefficients.
    """
    check_wavelet(wavelet)
    max_level = pywt.dwtn_max_level(gray.shape, wavelet)
    if not 1 <= level <= max(max_level, 1):
        raise ValueError(f"level must be between 1 and {max(max_level, 1)} for this image")
    coeffs = pywt.wavedec2(gray.astype(np.float64), wavelet, level=level)
    kept = [coeffs[0]]
    total = zeros = 0
    for det in coeffs[1:]:
        new = []
        for band in det:
            b = band.copy()
            b[np.abs(b) < threshold] = 0
            zeros += int(np.sum(b == 0))
            total += b.size
            new.append(b)
        kept.append(tuple(new))
    rec = pywt.waverec2(kept, wavelet)[:gray.shape[0], :gray.shape[1]]
    rec = np.clip(rec, 0, 255).astype(np.uint8)
    cA, (cH, cV, cD) = coeffs[0], coeffs[1]
    mse = float(np.mean((gray.astype(np.float64) - rec.astype(np.float64)) ** 2))
    return {"bands": (cA, cH, cV, cD), "reconstructed": rec,
            "psnr": 99.0 if mse == 0 else round(10 * np.log10(255.0 ** 2 / mse), 2),
            "zero_percent": round(100.0 * zeros / total, 2) if total else 0.0,
            "max_level": max_level}


def band_to_uint8(band):
    b = np.abs(band) if band.min() < 0 else band
    b = b - b.min()
    return np.uint8(255 * b / (b.max() or 1))


def student_blocks():
    """Lecture student task: Haar on [[1,2],[3,4]] and [[9,9],[0,0]]."""
    out = {}
    for name, blk in (("[[1,2],[3,4]]", [[1, 2], [3, 4]]), ("[[9,9],[0,0]]", [[9, 9], [0, 0]])):
        cA, (cH, cV, cD) = pywt.dwt2(np.array(blk), "haar")
        out[name] = {"cA": cA.tolist(), "cH": cH.tolist(), "cV": cV.tolist(), "cD": cD.tolist()}
    return out
