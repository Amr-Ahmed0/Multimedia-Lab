# ============================================================================
# Course: Multimedia Systems & Programming
# Session: 02 - Digital Images with OpenCV - Processing Core Engine (Python only)
# Instructor: Eng. Muhammad Ali Abdul Kareem - Sinai University
# ============================================================================
# Matrix inspection, grayscale (ITU-R 601), cv2.threshold, cv2.resize, cv2.rotate
# and the Matplotlib display demo. The browser only shows the results.

import io

import cv2
import matplotlib
matplotlib.use("Agg")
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


def to_gray(bgr):
    """cv2.cvtColor(img, cv2.COLOR_BGR2GRAY): 0.299 R + 0.587 G + 0.114 B."""
    return cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)


def pixel_info(bgr, x, y):
    h, w = bgr.shape[:2]
    x = int(min(max(x, 0), w - 1))
    y = int(min(max(y, 0), h - 1))
    b, g, r = (int(v) for v in bgr[y, x])
    gray = int(to_gray(bgr[y:y + 1, x:x + 1])[0, 0])
    return {"x": x, "y": y, "bgr": [b, g, r], "rgb": [r, g, b], "gray": gray,
            "hex": "#%02X%02X%02X" % (r, g, b)}


def channel_view(bgr, channel):
    """Keep one colour channel, zero the others (still shown as BGR for encoding)."""
    if channel == "all":
        return bgr
    idx = {"b": 0, "g": 1, "r": 2}[channel]
    out = np.zeros_like(bgr)
    out[:, :, idx] = bgr[:, :, idx]
    return out


def binary(bgr, threshold):
    """cv2.threshold(gray, T, 255, THRESH_BINARY)."""
    _, bw = cv2.threshold(to_gray(bgr), int(threshold), 255, cv2.THRESH_BINARY)
    return bw


def resize(bgr, width, height):
    if not (1 <= width <= MAX_RESIZE and 1 <= height <= MAX_RESIZE):
        raise ValueError(f"Width and height must be between 1 and {MAX_RESIZE} px")
    return cv2.resize(bgr, (int(width), int(height)))


def rotate(bgr, angle):
    if angle == 0:
        return bgr
    if angle not in ROTATIONS:
        raise ValueError("Angle must be 0, 90, 180 or 270")
    return cv2.rotate(bgr, ROTATIONS[angle])


def matplotlib_figure(bgr, figure_type="binary", colormap="gray", color_order="RGB",
                      axis_visible=False, threshold=127):
    """Render the plt.imshow demo as a real Matplotlib PNG. Returns (png_bytes, explanation_key)."""
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    gray = to_gray(bgr)
    fig, ax = plt.subplots(figsize=(6, 3.4), dpi=110)
    fig.patch.set_facecolor("#0E1218")
    ax.set_facecolor("#0E1218")
    key = "optimal"
    if figure_type == "binary":
        data = binary(bgr, threshold)
        cmap = colormap
        title = ("3. Binary Threshold Image (cmap='gray')" if colormap == "gray"
                 else "Binary Threshold with Default Colormap (viridis)")
        ax.imshow(data, cmap="gray" if colormap == "gray" else None, vmin=0, vmax=255)
        if colormap != "gray":
            key = "viridis"
    elif figure_type == "gray":
        title = ("2. Grayscale Image (cmap='gray')" if colormap == "gray"
                 else "Grayscale Image with Default Heatmap (viridis)")
        ax.imshow(gray, cmap="gray" if colormap == "gray" else None, vmin=0, vmax=255)
        if colormap != "gray":
            key = "viridis"
    else:
        if color_order == "BGR":
            title = "Raw OpenCV Image in Matplotlib (BGR Inverted Red/Blue)"
            ax.imshow(bgr)  # BGR array interpreted as RGB
            key = "bgr"
        else:
            title = "1. Original Image (RGB Converted)"
            ax.imshow(rgb)
    if key == "optimal" and axis_visible:
        key = "axis"
    ax.set_title(title, color="#F0F6FC", fontsize=10)
    if axis_visible:
        ax.tick_params(colors="#8B949E", labelsize=7)
        for s in ax.spines.values():
            s.set_color("#30363D")
    else:
        ax.axis("off")
    fig.tight_layout()
    buf = io.BytesIO()
    fig.savefig(buf, format="png", facecolor=fig.get_facecolor())
    plt.close(fig)
    return buf.getvalue(), key


def student_tasks(bgr):
    """The four student tasks of session02_digital_images.py."""
    gray = to_gray(bgr)
    total = int(gray.size)
    b100 = binary(bgr, 100)
    b127 = binary(bgr, 127)
    w100 = int(np.count_nonzero(b100))
    w127 = int(np.count_nonzero(b127))
    h, w = bgr.shape[:2]
    r150 = cv2.resize(bgr, (150, 150))
    r180 = cv2.rotate(bgr, cv2.ROTATE_180)
    r90 = cv2.rotate(bgr, cv2.ROTATE_90_CLOCKWISE)
    return {
        "task1": {"total": total, "white_100": w100, "white_127": w127,
                  "pct_100": round(w100 / total * 100, 1), "pct_127": round(w127 / total * 100, 1),
                  "more_white": w100 - w127, "passed": bool(w100 >= w127)},
        "task2": {"shape": list(r150.shape), "passed": r150.shape == (150, 150, 3)},
        "task3": {"shape_180": list(r180.shape), "shape_90": list(r90.shape),
                  "passed": bool(r180.shape == bgr.shape and r90.shape[:2] == (w, h))},
        "task4": {"cmap": "gray", "axis": "off", "passed": True},
    }
