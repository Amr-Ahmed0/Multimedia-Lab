# 🐍 Multimedia Lab - Backend (FastAPI)

The backend serves the website (`frontend/`) and the processing API from one server.

## Run

From the project root:

```bash
pip install -r processing/backend/requirements.txt
python processing/backend/main.py
# or: uvicorn main:app --app-dir processing/backend --port 8001
```

- Website: http://localhost:8001
- Interactive API docs: http://localhost:8001/docs

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Server status (the Session 03 page shows "FastAPI Server Online") |
| GET | `/api` | List of endpoints |
| POST | `/api/image/upload` | Form: `file`. Stores the image on the server, returns `image_id` |
| GET | `/api/image/builtin/{sample|synthetic}` | Built-in images |
| GET | `/api/section01/signal` | Query: `freq`, `duration`, `gain`, `fs`, `bits`. Wave, gain, samples, quantization, DAC arrays |
| GET | `/api/section01/wav` | Query: `freq`, `gain`. WAV tone made by Python |
| GET | `/api/section01/exercises` | Session 01 student tasks |
| POST | `/api/section02/view` | Form: `image_id`, `view` = matrix / gray / binary / resize / rotate / mpl, plus parameters |
| POST | `/api/section02/tasks` | Session 02 student tasks |
| POST | `/api/section03/analyze` | Form: `image_id`, `bins`, `mask_type`. All histograms |
| POST | `/api/section03/tasks` | Session 03 student tasks |
| POST | `/api/section04/analyze` | Form: `image_id`. CMY, ink plates, composite, averages |
| GET | `/api/section04/pixel` | Query: `r`, `g`, `b`. Single-pixel CMYK |
| POST | `/api/studio/process` | Form: `image_id`, `operation`, `options`, `adjustments` (JSON) |
| POST | `/api/section03/histogram` | Form: `file` (optional), `hist_type` = `grayscale` / `color` / `manual`, `bins` |
| POST | `/api/section03/mask` | Form: `file` (optional), `mask_type` = `square` / `top_half`, `bins` |
| POST | `/api/section03/verify-tasks` | Checks Student Tasks 1-3 |
| POST | `/api/section04/convert` | Form: `file` (optional). Returns CMY image, C/M/Y/K plates, reconstructed RGB (PNG data URIs) and ink coverage |
| GET | `/api/section04/benchmarks` | Single-pixel RGB to CMYK benchmark table |

If no `file` is sent, the built-in sample image is used.

## Tests

```bash
python -m pytest processing/backend
```

## Notes

- CORS is open (`*`) so the frontend can also be opened from another port or from a file.
- `outputs/` (project root) is served at `/outputs`.
- Use `opencv-python` 4.x (`requirements.txt` pins `<5`).
