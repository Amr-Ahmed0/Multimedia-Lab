# Section 07 - Wavelet transform router
import os
import sys
from typing import Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

HERE = os.path.dirname(os.path.abspath(__file__))
ENGINE_DIR = os.path.abspath(os.path.join(HERE, "..", "section-07"))
for p in (HERE, ENGINE_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

import section07_engine as eng  # noqa: E402
from image_utils import decode_upload, png_uri  # noqa: E402

router = APIRouter(prefix="/api/section07", tags=["Section 07 - Wavelets"])


@router.get("/haar-task")
async def haar_task():
    return {"success": True, "blocks": eng.student_blocks()}


@router.get("/wavelets")
async def wavelets():
    return {"success": True, "wavelets": list(eng.WAVELETS)}


@router.post("/dwt")
async def dwt(file: Optional[UploadFile] = File(None), wavelet: str = Form("db5"),
              level: int = Form(3), threshold: float = Form(0.0)):
    try:
        if threshold < 0:
            raise ValueError("threshold must be >= 0")
        data = await file.read() if file else None
        gray = decode_upload(data, gray=True, fallback=eng.synthetic_gray())
        r = eng.decompose(gray, wavelet, level, threshold)
        names = ("cA", "cH", "cV", "cD")
        return {
            "success": True, "shape": list(gray.shape), "wavelet": wavelet, "level": level,
            "threshold": threshold, "max_level": r["max_level"],
            "original": png_uri(gray),
            "bands": {n: png_uri(eng.band_to_uint8(b)) for n, b in zip(names, r["bands"])},
            "reconstructed": png_uri(r["reconstructed"]),
            "psnr": r["psnr"], "zero_percent": r["zero_percent"],
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
