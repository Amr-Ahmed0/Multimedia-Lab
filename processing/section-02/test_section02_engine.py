import os
import sys

import numpy as np
import pytest

sys.path.insert(0, os.path.dirname(__file__))
import section02_engine as eng


def img():
    rng = np.random.default_rng(1)
    return rng.integers(0, 256, (60, 80, 3), dtype=np.uint8)


def test_pixel_and_channels():
    a = img()
    p = eng.pixel_info(a, 5, 7)
    assert p["bgr"] == [int(v) for v in a[7, 5]] and p["rgb"] == p["bgr"][::-1]
    r = eng.channel_view(a, "r")
    assert r[:, :, 0].sum() == 0 and r[:, :, 1].sum() == 0 and (r[:, :, 2] == a[:, :, 2]).all()


def test_binary_only_two_values():
    b = eng.binary(img(), 127)
    assert set(np.unique(b)) <= {0, 255}


def test_resize_rotate_shapes():
    a = img()
    assert eng.resize(a, 150, 150).shape == (150, 150, 3)
    assert eng.rotate(a, 90).shape == (80, 60, 3)
    assert eng.rotate(a, 180).shape == a.shape
    with pytest.raises(ValueError):
        eng.rotate(a, 45)
    with pytest.raises(ValueError):
        eng.resize(a, 0, 10)


def test_tasks():
    t = eng.student_tasks(img())
    assert t["task1"]["white_100"] >= t["task1"]["white_127"]
    assert all(t[k]["passed"] for k in t)


def test_matplotlib_figure_png():
    png, key = eng.matplotlib_figure(img(), "gray", "viridis")
    assert png[:8] == b"\x89PNG\r\n\x1a\n" and key == "viridis"
    assert eng.matplotlib_figure(img(), "color", color_order="BGR")[1] == "bgr"
