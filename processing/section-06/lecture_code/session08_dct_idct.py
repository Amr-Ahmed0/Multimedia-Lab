"""
Multimedia Systems — Session 08: DCT and IDCT with Python, NumPy and OpenCV
8x8 block Discrete Cosine Transform, thresholding, and image reconstruction.
"""

import cv2
import numpy as np
import matplotlib.pyplot as plt

# 1) Load, crop to a multiple of 8, shift
import os
_path = "/content/flowers.jpg" if os.path.exists("/content/flowers.jpg") else "flowers.jpg"
image = cv2.imread(_path, 0)
if image is None:  # no photo next to the script: use a synthetic test image
    image = np.tile(np.linspace(0, 255, 256).astype(np.uint8), (256, 1))
    cv2.circle(image, (128, 128), 60, 40, -1)
h, w = image.shape
h, w = h - h % 8, w - w % 8
image = image[:h, :w]
shifted = np.float32(image) - 128

# 2) DCT on every 8x8 block
dct = np.zeros_like(shifted)
for i in range(0, h, 8):
    for j in range(0, w, 8):
        dct[i:i+8, j:j+8] = cv2.dct(shifted[i:i+8, j:j+8])

# 3) Thresholding: kill the small coefficients
T = 10
dct_small = dct.copy()
dct_small[np.abs(dct_small) < T] = 0
print("zeros:", np.sum(dct == 0), "->", np.sum(dct_small == 0))

# 4) IDCT on every 8x8 block, then shift back
rec = np.zeros_like(shifted)
for i in range(0, h, 8):
    for j in range(0, w, 8):
        rec[i:i+8, j:j+8] = cv2.idct(dct_small[i:i+8, j:j+8])
rec = np.clip(rec + 128, 0, 255).astype(np.uint8)

# 5) Show
plt.figure(figsize=(12, 4))
plt.subplot(1, 3, 1); plt.imshow(image, cmap="gray"); plt.title("Original"); plt.axis("off")
plt.subplot(1, 3, 2); plt.imshow(np.log(np.abs(dct_small) + 1), cmap="gray"); plt.title("DCT (log)"); plt.axis("off")
plt.subplot(1, 3, 3); plt.imshow(rec, cmap="gray"); plt.title("After IDCT"); plt.axis("off")
plt.show()
