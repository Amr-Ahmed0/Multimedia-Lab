"""API tests for the FastAPI backend. Run: python -m pytest processing/backend  (needs httpx + pytest)"""
import io
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import cv2
import numpy as np
from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def _png_bytes(h=120, w=160):
    img = np.zeros((h, w, 3), np.uint8)
    img[:, :, 2] = np.linspace(0, 255, w, dtype=np.uint8)
    img[:, :, 1] = 90
    ok, buf = cv2.imencode(".png", img)
    assert ok
    return buf.tobytes()


def test_health_and_frontend():
    assert client.get("/api/health").json()["status"] == "online"
    r = client.get("/")
    assert r.status_code == 200 and "Multimedia Lab" in r.text
    assert client.get("/js/app.js").status_code == 200


def test_section03_histograms():
    for t in ("grayscale", "color", "manual"):
        r = client.post("/api/section03/histogram", data={"hist_type": t},
                        files={"file": ("a.png", _png_bytes(), "image/png")})
        assert r.status_code == 200, r.text
        assert r.json()["plot_image"].startswith("data:image/png;base64,")


def test_section03_mask_and_tasks():
    r = client.post("/api/section03/mask", data={"mask_type": "top_half"},
                    files={"file": ("a.png", _png_bytes(), "image/png")})
    assert r.status_code == 200
    r = client.post("/api/section03/verify-tasks", files={"file": ("a.png", _png_bytes(), "image/png")})
    tasks = r.json()["tasks"]
    assert all(tasks[k]["passed"] for k in ("task1", "task2", "task3"))


def test_section04_convert_and_benchmarks():
    r = client.post("/api/section04/convert", files={"file": ("a.png", _png_bytes(), "image/png")})
    j = r.json()
    assert r.status_code == 200 and set(j["separations"]) == {"c", "m", "y", "k"}
    assert client.post("/api/section04/convert").status_code == 200  # synthetic image
    bad = client.post("/api/section04/convert", files={"file": ("a.png", b"garbage", "image/png")})
    assert bad.status_code == 400
    assert len(client.get("/api/section04/benchmarks").json()["colors"]) == 6


def test_section05_quantize():
    r = client.post("/api/section05/quantize", data={"bits": "4,2"},
                    files={"file": ("a.png", _png_bytes(), "image/png")})
    assert r.status_code == 200, r.text
    j = r.json()
    assert [x["bits"] for x in j["results"]] == [4, 2]
    assert j["results"][1]["levels_used"] <= 4
    assert client.post("/api/section05/quantize", data={"bits": "0"}).status_code == 400
    assert client.post("/api/section05/quantize").json()["success"]  # synthetic sample
    assert client.get("/api/section05/student-task").json()["result"]["2-bit"] == [0, 0, 85, 85, 170, 255]


def test_section06_dct():
    r = client.post("/api/section06/dct", data={"threshold": "20"},
                    files={"file": ("a.png", _png_bytes(), "image/png")})
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["zeros_after"] >= j["zeros_before"] and j["reconstructed"].startswith("data:image/png")
    assert client.post("/api/section06/dct", data={"threshold": "-1"}).status_code == 400


def test_section07_dwt():
    r = client.post("/api/section07/dwt", data={"wavelet": "haar", "level": "2", "threshold": "5"},
                    files={"file": ("a.png", _png_bytes(), "image/png")})
    assert r.status_code == 200, r.text
    assert set(r.json()["bands"]) == {"cA", "cH", "cV", "cD"}
    assert client.post("/api/section07/dwt", data={"wavelet": "nope"}).status_code == 400
    assert client.post("/api/section07/dwt", data={"level": "50"}).status_code == 400
    assert client.get("/api/section07/haar-task").json()["success"]


# ---- Python-only pages: image store + Sessions 01-04 + Image Studio ----
def _sample_id():
    r = client.get("/api/image/builtin/sample")
    assert r.status_code == 200
    return r.json()["image_id"]


def test_section01_signal_wav_exercises():
    j = client.get("/api/section01/signal?freq=5&duration=1&gain=2&fs=25&bits=3").json()
    assert j["sampled"]["num_samples"] == 25 and j["quantized"]["levels"] == 8
    assert client.get("/api/section01/signal?freq=0").status_code == 400
    w = client.get("/api/section01/wav?freq=5&gain=1")
    assert w.status_code == 200 and w.content[:4] == b"RIFF"
    assert client.get("/api/section01/exercises").json()["task1"]["max_amplitude"] == 0.5


def test_upload_and_section02():
    import cv2, numpy as np
    ok, buf = cv2.imencode(".png", np.full((40, 60, 3), 200, np.uint8))
    up = client.post("/api/image/upload", files={"file": ("a.png", buf.tobytes(), "image/png")}).json()
    assert (up["height"], up["width"]) == (40, 60)
    iid = up["image_id"]
    v = client.post("/api/section02/view", data={"image_id": iid, "view": "rotate", "angle": 90}).json()
    assert v["shape"] == [60, 40, 3] and v["image"].startswith("data:image/png")
    b = client.post("/api/section02/view", data={"image_id": iid, "view": "binary", "threshold": 100}).json()
    assert b["white"] == 2400
    m = client.post("/api/section02/view", data={"image_id": iid, "view": "mpl"}).json()
    assert m["image"].startswith("data:image/png")
    assert client.post("/api/section02/tasks", data={"image_id": iid}).json()["tasks"]["task2"]["passed"]
    assert client.post("/api/section02/view", data={"image_id": "nope", "view": "gray"}).status_code == 404
    assert client.post("/api/image/upload", files={"file": ("a.png", b"junk", "image/png")}).status_code == 400


def test_section03_analyze_and_tasks():
    iid = _sample_id()
    j = client.post("/api/section03/analyze", data={"image_id": iid, "bins": 16, "mask_type": "top_half"}).json()
    assert len(j["gray"]) == 16 and len(j["gray256"]) == 256
    assert sum(j["gray256"]) == j["total_pixels"] and sum(j["manual"]) == j["total_pixels"]
    assert j["masked"]["active_pixels"] == (j["height"] // 2) * j["width"]
    t = client.post("/api/section03/tasks", data={"image_id": iid}).json()["tasks"]
    assert all(t[k]["passed"] for k in t)


def test_section04_analyze_and_pixel():
    j = client.post("/api/section04/analyze", data={"image_id": "synthetic"}).json()
    assert j["max_error"] <= 1 and set(j["plates"]) == {"c", "m", "y", "k"}
    p = client.get("/api/section04/pixel?r=255&g=0&b=0").json()
    assert (round(p["c"], 2), round(p["m"], 2), round(p["y"], 2), round(p["k"], 2)) == (0.0, 1.0, 1.0, 0.0)
    assert client.get("/api/section04/pixel?r=300&g=0&b=0").status_code == 400


def test_studio_process():
    iid = _sample_id()
    r = client.post("/api/studio/process", data={"image_id": iid, "operation": "resize", "options": '{"width": 50, "height": 40}'}).json()
    assert r["shape"] == [40, 50, 3]
    r = client.post("/api/studio/process", data={"image_id": "synthetic", "operation": "none", "adjustments": '{"brightness": 50, "blur": 2}'})
    assert r.status_code == 200
    assert client.post("/api/studio/process", data={"image_id": "synthetic", "operation": "bogus"}).status_code == 400
