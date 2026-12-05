# Section 06 - DCT / IDCT router
import os
import sys
from typing import Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

HERE = os.path.dirname(os.path.abspath(__file__))
ENGINE_DIR = os.path.abspath(os.path.join(HERE, "..", "section-06"))
for p in (HERE, ENGINE_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

import section06_engine as eng  # noqa: E402
from image_utils import decode_upload, png_uri  # noqa: E402

router = APIRouter(prefix="/api/section06", tags=["Section 06 - DCT"])


@router.post("/dct")
async def dct(file: Optional[UploadFile] = File(None), threshold: float = Form(10.0)):
    try:
        if threshold < 0:
            raise ValueError("threshold must be >= 0")
        data = await file.read() if file else None
        gray = decode_upload(data, gray=True, fallback=eng.synthetic_gray())
        r = eng.compress(gray, threshold)
        return {
            "success": True, "shape": list(r["gray"].shape), "threshold": threshold,
            "original": png_uri(r["gray"]),
            "dct": png_uri(eng.log_spectrum(r["dct_small"])),
            "reconstructed": png_uri(r["reconstructed"]),
            "zeros_before": r["zeros_before"], "zeros_after": r["zeros_after"],
            "zero_percent": r["zero_percent"], "psnr": r["psnr"],
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
