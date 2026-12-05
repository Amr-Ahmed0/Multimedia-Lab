# 🎨 Session 04 - Color Models: CMY & CMYK with Python & OpenCV

**Course:** Multimedia Systems & Programming - Sinai University  
**Instructor:** Eng. Muhammad Ali Abdul Kareem

## Files

| File | Purpose |
|---|---|
| `session06_color_models.py` | Curriculum script (CMY, CMYK, ink plates, student task) |
| `section04_engine.py` | Reusable functions used by the tests and the API |
| `test_section04.py` | 6 unit tests |

## Theory

**CMY (subtractive).** Normalise to 0..1, then `C = 1 - R`, `M = 1 - G`, `Y = 1 - B`.

**CMYK (printing).** `K = 1 - max(R, G, B)`; `C = (1 - R - K) / (1 - K)`, same for M and Y. For pure black `K = 1`, so the denominator is 0. The script adds `1e-10` to avoid 0/0 (NaN).

**Preview trap.** `plt.imshow` treats a 4-channel array as RGBA, so the K plate would become transparency. Plot the four plates separately with `cmap="gray_r"`.

**Reconstruction.** `RGB = 255 (1 - CMY)(1 - K)`.

## Run

```bash
python processing/section-04/session06_color_models.py        # add MPLBACKEND=Agg on a headless machine
python -m unittest discover -s processing/section-04 -p "test_*.py"
```

Without `flowers.jpg` next to the script, a synthetic 300x300 image (red, green, blue, yellow, white circle) is used.

Expected single-pixel output: white (0,0,0,0), black (0,0,0,1), red (0,1,1,0), green (1,0,1,0), blue (1,1,0,0), yellow (0,0,1,0).

## Web and API

- Frontend: `frontend/js/section04.js` (open "Color Models" in the sidebar)
- API: `POST /api/section04/convert`, `GET /api/section04/benchmarks`
