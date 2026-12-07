# ============================================================================
# Course: Multimedia Systems & Programming
# Session: 02 - Digital Images with OpenCV & Matplotlib
# Instructor: Eng. Muhammad Ali Abdul Kareem - Sinai University
# ============================================================================
# This file is the lecture code (session04_digital_images.py) itself: the same
# OpenCV and Matplotlib calls, the same variable names, step by step. Each step
# is wrapped in one small function so the web page can call it. plt.show()
# cannot run on a server, so the Matplotlib figure is saved as a PNG instead.
# ============================================================================

import io

import cv2
import matplotlib
matplotlib.use("Agg")   # server: draw off-screen, no window
import matplotlib.pyplot as plt
import numpy as np

ROTATIONS = {
    90: cv2.ROTATE_90_CLOCKWISE,
    180: cv2.ROTATE_180,
    270: cv2.ROTATE_90_COUNTERCLOCKWISE,
}
ROTATION_NAMES = {
    0: "None (0°)",
    90: "cv2.ROTATE_90_CLOCKWISE",
    180: "cv2.ROTATE_180",
    270: "cv2.ROTATE_90_COUNTERCLOCKWISE",
}
MAX_RESIZE = 4000


# ============================================================================
# 1. INSPECT THE NUMPY ARRAY (img.shape, img[y][x])
# ============================================================================
def pixel_info(bgr, x=0, y=0):
    h, w = bgr.shape[:2]
    x = int(min(max(x, 0), w - 1))      # keep the clicked pixel inside the image
    y = int(min(max(y, 0), h - 1))
    b, g, r = bgr[y, x]                 # lecture: img[0][0] -> [B, G, R]
    gray = int(cv2.cvtColor(bgr[y:y + 1, x:x + 1], cv2.COLOR_BGR2GRAY)[0, 0])
    return {"x": x, "y": y, "bgr": [int(b), int(g), int(r)], "rgb": [int(r), int(g), int(b)],
            "gray": gray, "hex": "#%02X%02X%02X" % (int(r), int(g), int(b))}


def channel_view(bgr, channel):
    """Show one colour channel on its own (page feature, not from the lecture)."""
    if channel == "all":
        return bgr
    idx = {"b": 0, "g": 1, "r": 2}[channel]
    out = np.zeros_like(bgr)
    out[:, :, idx] = bgr[:, :, idx]
    return out


# ============================================================================
# 2. GRAYSCALE CONVERSION & 3. BINARY THRESHOLD
# ============================================================================
def to_gray(bgr):
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    return gray


def binary(bgr, threshold=127):
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    _, binary_image = cv2.threshold(gray, int(threshold), 255, cv2.THRESH_BINARY)
    return binary_image


# ============================================================================
# 4. RESIZE & 5. ROTATE
# ============================================================================
def resize(bgr, width=300, height=300):
    if not (1 <= width <= MAX_RESIZE and 1 <= height <= MAX_RESIZE):
        raise ValueError(f"Width and height must be between 1 and {MAX_RESIZE} px")
    resized = cv2.resize(bgr, (int(width), int(height)))   # cv2.resize takes (Width, Height)
    return resized


def rotate(bgr, angle=90):
    if angle == 0:
        return bgr
    if angle not in ROTATIONS:
        raise ValueError("Angle must be 0, 90, 180 or 270")
    rotated = cv2.rotate(bgr, ROTATIONS[angle])
    return rotated


# ============================================================================
# 6. PLOT WITH MATPLOTLIB (cv2.cvtColor, title, cmap, axis)
# ============================================================================
def matplotlib_figure(bgr, figure_type="binary", colormap="gray", color_order="RGB",
                      axis_visible=False, threshold=127):
    """The lecture's plt.imshow demo, saved as PNG bytes. Returns (png_bytes, key)."""
    img_rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)     # Matplotlib expects RGB
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)

    fig, ax = plt.subplots(figsize=(6, 3.4), dpi=110)
    key = "optimal"

    if figure_type == "gray":
        # 2. Grayscale (cmap='gray' is essential!)
        ax.imshow(gray, cmap="gray" if colormap == "gray" else None)
        ax.set_title('Grayscale (cmap="gray")' if colormap == "gray"
                     else "Grayscale with the default colormap (viridis)")
        if colormap != "gray":
            key = "viridis"

    elif figure_type == "binary":
        # 3. Binary Threshold
        _, binary_image = cv2.threshold(gray, int(threshold), 255, cv2.THRESH_BINARY)
        ax.imshow(binary_image, cmap="gray" if colormap == "gray" else None)
        ax.set_title("Binary Threshold (T=%d, cmap='gray')" % int(threshold) if colormap == "gray"
                     else "Binary Threshold with the default colormap (viridis)")
        if colormap != "gray":
            key = "viridis"

    elif color_order == "BGR":
        # The trap: OpenCV gives BGR, Matplotlib reads it as RGB -> red and blue swap
        ax.imshow(bgr)
        ax.set_title("Raw OpenCV image in Matplotlib (red and blue swapped)")
        key = "bgr"

    else:
        # 1. Color Image (RGB)
        ax.imshow(img_rgb)
        ax.set_title("Original (RGB)")

    if key == "optimal" and axis_visible:
        key = "axis"
    if axis_visible:
        ax.tick_params(labelsize=7)     # axis coordinates stay visible
    else:
        ax.axis("off")                  # hides x & y coordinate ticks

    fig.tight_layout()
    buf = io.BytesIO()
    fig.savefig(buf, format="png")
    plt.close(fig)
    return buf.getvalue(), key


# ============================================================================
# 7. STUDENT PRACTICE TASK SOLUTION
# ============================================================================
def student_tasks(bgr):
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    total = int(gray.size)

    # 1. Threshold at 100 (compare with the 127 threshold above)
    _, binary_100 = cv2.threshold(gray, 100, 255, cv2.THRESH_BINARY)
    _, binary_127 = cv2.threshold(gray, 127, 255, cv2.THRESH_BINARY)
    white_100 = int(np.count_nonzero(binary_100))
    white_127 = int(np.count_nonzero(binary_127))

    # 2. Resize to (150, 150)
    task_resized = cv2.resize(bgr, (150, 150))

    # 3. Rotate 180 degrees (and 90 to compare the shapes)
    task_rotated = cv2.rotate(bgr, cv2.ROTATE_180)
    task_rotated_90 = cv2.rotate(bgr, cv2.ROTATE_90_CLOCKWISE)
    h, w = bgr.shape[:2]

    return {
        "task1": {"total": total, "white_100": white_100, "white_127": white_127,
                  "pct_100": round(white_100 / total * 100, 1),
                  "pct_127": round(white_127 / total * 100, 1),
                  "more_white": white_100 - white_127, "passed": bool(white_100 >= white_127)},
        "task2": {"shape": list(task_resized.shape), "passed": task_resized.shape == (150, 150, 3)},
        "task3": {"shape_180": list(task_rotated.shape), "shape_90": list(task_rotated_90.shape),
                  "passed": bool(task_rotated.shape == bgr.shape and task_rotated_90.shape[:2] == (w, h))},
        "task4": {"cmap": "gray", "axis": "off", "passed": True},
    }
