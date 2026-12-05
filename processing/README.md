# ⚙️ Multimedia Lab - Processing Layer

All Python code of the project lives here: one folder per course session, plus the FastAPI backend that serves the website and exposes the algorithms as an API.

```text
processing/
├── backend/      FastAPI server (API + serves ../frontend)
├── section-01/   Digital Sound            (script + README)
├── section-02/   Digital Images           (script + tests + README + sample image)
├── section-03/   Image Histogram          (script + engine + tests + README)
└── section-04/   Color Models CMY & CMYK  (script + engine + tests + README)
```

| Section | Script (for the course) | Engine (reused by tests and API) | Tests |
|---|---|---|---|
| 01 | `session_01_digital_sound.py` | - | - |
| 02 | `session02_digital_images.py` | - | `test_session02.py` |
| 03 | `section-03.py` | `section03_engine.py` | `test_section03.py` |
| 04 | `session06_color_models.py` | `section04_engine.py` | `test_section04.py` |

## Setup and run

```bash
pip install -r processing/backend/requirements.txt
pip install scipy matplotlib pytest

python processing/backend/main.py        # website + API on http://localhost:8000
python run_all_tests.py                  # all tests (run from the project root)
```

## Key formulas

- **Grayscale**: `Y = 0.299 R + 0.587 G + 0.114 B`
- **Histogram**: `cv2.calcHist([img], [0], mask, [bins], [0, 256])`; `hist.sum() == H * W` when no mask is used.
- **CMY**: `C = 1 - R`, `M = 1 - G`, `Y = 1 - B` (values in 0..1)
- **CMYK**: `K = 1 - max(R, G, B)`, `C = (1 - R - K) / (1 - K + 1e-10)` (same for M, Y)
- **Reconstruction**: `RGB = 255 (1 - CMY)(1 - K)`
- **Nyquist**: `Fs >= 2 * fmax`

> OpenCV note: use `opencv-python` 4.x. The engines also normalise `cv2.calcHist` output to shape `(bins, 1)`, so they work on OpenCV 5 too.
