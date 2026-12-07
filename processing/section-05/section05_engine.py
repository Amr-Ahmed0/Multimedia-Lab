# ============================================================================
# Course: Multimedia Systems & Programming
# Session: 05 - Image Quantization with Python, NumPy & OpenCV
# Instructor: Eng. Muhammad Ali Abdul Kareem — Sinai University
# ============================================================================
# This file is the lecture code (session07_image_quantization.py) itself:
# np.linspace bin edges + np.digitize + the bin-edge lookup, for 5, 4, 3, 2 and
# 1 bits, and the student lab task on a NumPy row. Each step is wrapped in one
# small function so the web page can call it. plt.show() cannot run on a
# server, so the page draws the quantized images in the browser.
# ============================================================================

import cv2
import numpy as np


# ============================================================================
# 1. READ IMAGE (the lecture's synthetic fallback when no photo is found)
# ============================================================================
def synthetic_image():
    x = np.linspace(0, 255, 300, dtype=np.uint8)
    gradient = np.tile(x, (300, 1))
    bgr_image = cv2.merge([gradient, gradient.T, 255 - gradient])
    cv2.circle(bgr_image, (150, 150), 60, (255, 255, 255), -1)
    image = cv2.cvtColor(bgr_image, cv2.COLOR_BGR2RGB)
    return image


# ============================================================================
# 2. IMAGE QUANTIZATION PIPELINE
#    Step 1: np.linspace creates evenly spaced bin edges from 0 to image.max()
#    Step 2: np.digitize assigns each pixel to its bin index (1-based)
#    Step 3: the bin index (minus 1) is mapped back to its bin edge value
# ============================================================================
def quantize(image, bits=5):
    if not 1 <= bits <= 8:
        raise ValueError("bits must be between 1 and 8")
    bins = np.linspace(0, image.max(), 2 ** bits)
    digitization = np.digitize(image, bins)
    quantized = np.vectorize(bins.tolist().__getitem__)(digitization - 1).astype(int)
    return quantized.astype(np.uint8)


def psnr(original, quantized):
    """Image quality in dB - a page number, not part of the lecture."""
    mse = float(np.mean((original.astype(np.float64) - quantized.astype(np.float64)) ** 2))
    return 99.0 if mse == 0 else round(10 * np.log10(255.0 ** 2 / mse), 2)


def quantize_all(image, bits_list=(5, 4, 3, 2, 1)):
    results = []
    for bits in bits_list:
        quantized = quantize(image, bits)
        results.append({"bits": bits, "levels": 2 ** bits,
                        "levels_used": int(len(np.unique(quantized))),
                        "psnr": psnr(image, quantized), "image": quantized})
    return results


# ============================================================================
# 3. STUDENT LAB TASK: 2-BIT & 1-BIT QUANTIZATION ON A NUMPY ARRAY
# ============================================================================
def student_task(values=(0, 50, 100, 150, 200, 255)):
    test_image = np.array([values])
    results = {}
    for bits in (2, 1):
        bins_task = np.linspace(0, test_image.max(), 2 ** bits)
        task = np.digitize(test_image, bins_task)
        task = np.vectorize(bins_task.tolist().__getitem__)(task - 1).astype(int)
        results[f"{bits}-bit"] = task.tolist()[0]
    return results
