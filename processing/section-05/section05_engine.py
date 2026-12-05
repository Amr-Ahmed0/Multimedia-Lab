# ============================================================================
# Course: Multimedia Systems & Programming
# Session: 05 - Image Quantization (Week 7 of the course site)
# Processing core: np.linspace + np.digitize quantization, as in the lecture.
# ============================================================================

import numpy as np

MAX_SIDE = 640


def synthetic_image():
    """300x300 RGB gradient with a white circle (same idea as the lecture fallback)."""
    x = np.tile(np.linspace(0, 255, 300).astype(np.uint8), (300, 1))
    img = np.dstack([x, x.T, 255 - x])
    yy, xx = np.ogrid[:300, :300]
    img[(yy - 150) ** 2 + (xx - 150) ** 2 <= 60 ** 2] = 255
    return img


def quantize(image, bits):
    """Reduce `image` to 2**bits levels (lecture method).

    edges = linspace(0, image.max(), 2**bits); each pixel is replaced by the
    lower edge of the bin it falls in.
    """
    if not 1 <= bits <= 8:
        raise ValueError("bits must be between 1 and 8")
    image = np.asarray(image)
    top = int(image.max())
    edges = np.linspace(0, top, 2 ** bits)
    idx = np.digitize(image, edges) - 1
    return np.clip(np.round(edges[idx]), 0, 255).astype(np.uint8)


def psnr(a, b):
    mse = float(np.mean((a.astype(np.float64) - b.astype(np.float64)) ** 2))
    return 99.0 if mse == 0 else round(10 * np.log10(255.0 ** 2 / mse), 2)


def quantize_all(image, bits_list=(5, 4, 3, 2, 1)):
    """List of dicts: bits, levels (allowed), levels_used, psnr, image."""
    out = []
    for b in bits_list:
        q = quantize(image, b)
        out.append({"bits": b, "levels": 2 ** b, "levels_used": int(len(np.unique(q))),
                    "psnr": psnr(image, q), "image": q})
    return out


def student_task(values=(0, 50, 100, 150, 200, 255)):
    """The lecture's lab task: 2-bit and 1-bit quantization of a NumPy row."""
    arr = np.array([values])
    res = {}
    for b in (2, 1):
        edges = np.linspace(0, arr.max(), 2 ** b)
        res[f"{b}-bit"] = edges[np.digitize(arr, edges) - 1].astype(int).tolist()[0]
    return res
