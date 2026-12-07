# ============================================================================
# Course: Multimedia Systems & Programming
# Session: 03 (Curriculum Session 05) - Image Histogram with Python & OpenCV
# Instructor: Eng. Muhammad Ali Abdul Kareem — Sinai University
# ============================================================================
# This file is the lecture code (session05_histogram.py) itself: plt.hist, the
# np.zeros manual counting loop, cv2.calcHist for gray and for the three BGR
# channels, the mask, and the three student tasks. Each step is wrapped in one
# small function so the web page can call it. plt.show() cannot run on a
# server, so the page draws the histograms in the browser from these numbers.
# ============================================================================

import os

import cv2
import numpy as np


# ============================================================================
# 1. READ IMAGES (GRAYSCALE & COLOR)
# ============================================================================
def load_image(image_input=None):
    """cv2.imread like the lecture. Also accepts uploaded bytes or an open BGR array."""
    if isinstance(image_input, np.ndarray):
        if len(image_input.shape) == 2:                 # already grayscale
            return image_input, cv2.cvtColor(image_input, cv2.COLOR_GRAY2BGR)
        return cv2.cvtColor(image_input, cv2.COLOR_BGR2GRAY), image_input

    if isinstance(image_input, bytes):
        img = cv2.imdecode(np.frombuffer(image_input, np.uint8), cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("Failed to decode image from provided bytes.")
        return cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), img

    # Colab: /content/image_name.jpg; Local: image_name.jpg in the section folder
    image_path = os.path.join(os.path.dirname(__file__), "image_name.jpg")
    if not os.path.exists(image_path):
        image_path = os.path.join(os.path.dirname(__file__), "..", "frontend", "assets", "images", "hero_landscape.jpg")
    gray = cv2.imread(image_path, 0)
    img = cv2.imread(image_path)
    return gray, img


# ============================================================================
# 2. HISTOGRAM WITH CV2.CALCHIST (GRAYSCALE)
# ============================================================================
def calc_grayscale_histogram(gray, bins=256):
    # lecture: hist = cv2.calcHist([gray], [0], None, [256], [0, 256])   -> shape (256, 1)
    hist = cv2.calcHist([gray], [0], None, [bins], [0, 256]).reshape(-1, 1)
    return {"bins": bins,
            "histogram": [float(val[0]) for val in hist],
            "shape": list(hist.shape),
            "total_pixels": int(hist.sum()),
            "zero_pixel_count": int(hist[0][0])}


# ============================================================================
# 3. MANUAL COUNTING WITH NP.ZEROS
# ============================================================================
def calc_manual_histogram(gray):
    hist_manual = np.zeros(256, dtype=int)   # 256 empty buckets
    for row in gray:                         # every row of the image
        for pixel in row:                    # every pixel in that row
            hist_manual[pixel] += 1          # add 1 to its bucket
    return {"bins": 256,
            "histogram": [int(x) for x in hist_manual],
            "shape": [256],
            "total_pixels": int(hist_manual.sum())}


# ============================================================================
# 4. COLOR HISTOGRAM (BGR CHANNELS)
# ============================================================================
def calc_color_histogram(img, bins=256):
    channels = {}
    for i, col in enumerate(('b', 'g', 'r')):
        h = cv2.calcHist([img], [i], None, [bins], [0, 256]).reshape(-1, 1)
        channels[col] = [float(val[0]) for val in h]
    return {"bins": bins, "blue": channels['b'], "green": channels['g'],
            "red": channels['r'], "shape": [bins, 1]}


# ============================================================================
# 5. HISTOGRAM MASKING (SPECIFIC REGIONS)
# ============================================================================
def calc_masked_histogram(gray, mask_type="square", custom_mask=None, bins=256):
    h, w = gray.shape
    if custom_mask is not None:
        mask = custom_mask
    else:
        mask = np.zeros(gray.shape, np.uint8)   # all black
        if mask_type == "top_half":
            mask[:h // 2, :] = 255              # top half only (student task 3)
        elif mask_type == "none":
            mask[:] = 255                       # whole image
        else:
            mask[50:150, 50:150] = 255          # white square, as in the lecture

    hist_masked = cv2.calcHist([gray], [0], mask, [bins], [0, 256]).reshape(-1, 1)
    active_mask_pixels = int(np.count_nonzero(mask == 255))
    if mask_type == "top_half":
        y_start, y_end, x_start, x_end = 0, h // 2, 0, w
    elif mask_type == "none":
        y_start, y_end, x_start, x_end = 0, h, 0, w
    else:
        y_start, y_end, x_start, x_end = 50, min(150, h), 50, min(150, w)

    return {"mask_type": mask_type,
            "bins": bins,
            "histogram": [float(val[0]) for val in hist_masked],
            "shape": list(hist_masked.shape),
            "active_mask_pixels": active_mask_pixels,
            "total_pixels_in_hist": int(hist_masked.sum()),
            "mask_bounds": {"height": h, "width": w, "x_start": x_start, "x_end": x_end,
                            "y_start": y_start, "y_end": y_end}}


# ============================================================================
# 6. STUDENT PRACTICE TASKS SOLUTION
# ============================================================================
def execute_student_tasks(gray):
    h, w = gray.shape
    total_pixels = h * w

    # Task 1: 16-bin histogram
    hist16 = cv2.calcHist([gray], [0], None, [16], [0, 256]).reshape(-1, 1)
    task1_valid = hist16.shape == (16, 1)

    # Task 2: Verify total count equals total pixels (H * W)
    hist_all = cv2.calcHist([gray], [0], None, [256], [0, 256]).reshape(-1, 1)
    hist_sum = int(hist_all.sum())
    task2_valid = hist_sum == total_pixels

    # Task 3: Histogram of top half with a mask
    mask_top = np.zeros(gray.shape, np.uint8)
    mask_top[:h // 2, :] = 255   # top half only
    top_hist = cv2.calcHist([gray], [0], mask_top, [256], [0, 256]).reshape(-1, 1)
    top_pixels = int(top_hist.sum())
    expected_top_pixels = (h // 2) * w
    task3_valid = top_pixels == expected_top_pixels

    return {
        "task1": {"title": "Task 1: 16-Bin Histogram", "bins": 16,
                  "shape": list(hist16.shape), "expected_shape": [16, 1],
                  "passed": bool(task1_valid), "histogram": [float(val[0]) for val in hist16]},
        "task2": {"title": "Task 2: Total Pixel Verification (hist.sum() vs H*W)",
                  "hist_sum": hist_sum, "total_pixels": total_pixels, "h": h, "w": w,
                  "passed": bool(task2_valid)},
        "task3": {"title": "Task 3: Top Half Mask Histogram", "top_pixels": top_pixels,
                  "expected_top_pixels": expected_top_pixels, "passed": bool(task3_valid),
                  "histogram": [float(val[0]) for val in top_hist]},
    }
