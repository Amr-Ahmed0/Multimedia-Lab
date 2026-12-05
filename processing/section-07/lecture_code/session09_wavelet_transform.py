# ============================================================================
# Course: Multimedia Systems & Programming
# Session: 09 - Wavelet Transform with Python, PyWavelets & OpenCV
# Instructor: Eng. Muhammad Ali Abdul Kareem — Sinai University
# ============================================================================
# Note: In Google Colab, install PyWavelets once before running:
#   !pip install PyWavelets

import os
import cv2
import numpy as np
import pywt
import matplotlib.pyplot as plt


def show_bands(cA, cH, cV, cD, title_prefix=""):
    """Display the 4 DWT sub-bands (cA, cH, cV, cD) in a 2x2 grayscale grid."""
    bands = [
        (cA, f"{title_prefix}cA (Approximation)"),
        (cH, f"{title_prefix}cH (Horizontal)"),
        (cV, f"{title_prefix}cV (Vertical)"),
        (cD, f"{title_prefix}cD (Diagonal)"),
    ]
    plt.figure(figsize=(8, 6))
    for i, (band, label) in enumerate(bands, 1):
        plt.subplot(2, 2, i)
        plt.imshow(band, cmap="gray")
        plt.title(label)
        plt.xticks([])
        plt.yticks([])
    plt.tight_layout()
    plt.show()


# ============================================================================
# 1. LOAD IMAGE (GRAYSCALE)
# ============================================================================
# Colab: upload file to /content/flowers.jpg; Local: flowers.jpg in folder
image_path = "/content/flowers.jpg" if os.path.exists("/content/flowers.jpg") else "flowers.jpg"
image = cv2.imread(image_path, cv2.IMREAD_GRAYSCALE)

if image is None:
    print(f"Warning: '{image_path}' not found! Generating a synthetic sample image for demonstration.")
    x = np.linspace(0, 255, 256, dtype=np.uint8)
    y = np.linspace(0, 255, 256, dtype=np.uint8)
    xv, yv = np.meshgrid(x, y)
    image = ((xv // 2) + (yv // 2)).astype(np.uint8)
    cv2.rectangle(image, (40, 40), (140, 140), 240, 4)
    cv2.circle(image, (180, 170), 45, 30, -1)

print(f"Loaded grayscale image shape: {image.shape}, dtype: {image.dtype}")

plt.figure(figsize=(5, 4))
plt.imshow(image, cmap="gray")
plt.title("Original Grayscale Image")
plt.xticks([])
plt.yticks([])
plt.show()


# ============================================================================
# 2. SINGLE-LEVEL 2D DWT & INVERSE DWT (dwt2 / idwt2)
# ============================================================================
c = pywt.dwt2(image, "db5")
cA = c[0]
(cH, cV, cD) = c[1]

show_bands(cA, cH, cV, cD, title_prefix="Level 1 · ")

image_rec = pywt.idwt2(c, "db5")
plt.figure(figsize=(5, 4))
plt.imshow(image_rec, cmap="gray")
plt.title("Reconstructed with pywt.idwt2")
plt.xticks([])
plt.yticks([])
plt.show()


# ============================================================================
# 3. MULTI-LEVEL 2D DWT & RECONSTRUCTION (wavedec2 / waverec2, level=3)
# ============================================================================
coeffs = pywt.wavedec2(image, "db5", level=3)
cA3 = coeffs[0]
(cH3, cV3, cD3) = coeffs[1]

show_bands(cA3, cH3, cV3, cD3, title_prefix="Level 3 · ")

img_rec_multi = pywt.waverec2(coeffs, "db5")
plt.figure(figsize=(5, 4))
plt.imshow(img_rec_multi, cmap="gray")
plt.title("Reconstructed with pywt.waverec2 (3 Levels)")
plt.xticks([])
plt.yticks([])
plt.show()


# ============================================================================
# 4. STUDENT TASK: 2x2 BLOCK WITH HAAR WAVELET
# ============================================================================
block = np.array([[1, 2], [3, 4]])
b_cA, (b_cH, b_cV, b_cD) = pywt.dwt2(block, "haar")
print("\n--- 2x2 Block [[1, 2], [3, 4]] ---")
print("cA:\n", b_cA)
print("cH:\n", b_cH)
print("cV:\n", b_cV)
print("cD:\n", b_cD)

block_edge = np.array([[9, 9], [0, 0]])
e_cA, (e_cH, e_cV, e_cD) = pywt.dwt2(block_edge, "haar")
print("\n--- 2x2 Block [[9, 9], [0, 0]] ---")
print("cA:", e_cA, "cH:", e_cH, "cV:", e_cV, "cD:", e_cD)
