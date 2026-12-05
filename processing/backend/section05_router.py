# Section 05 - Image Quantization router
import os
import sys
from typing import Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

HERE = os.path.dirname(os.path.abspath(__file__))
ENGINE_DIR = os.path.abspath(os.path.join(HERE, "..", "section-05"))
for p in (HERE, ENGINE_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

import section05_engine as eng  # noqa: E402
from image_utils import decode_upload, png_uri  # noqa: E402

router = APIRouter(prefix="/api/section05", tags=["Section 05 - Quantization"])


@router.get("/student-task")
async def student_task():
    return {"success": True, "input": [0, 50, 100, 150, 200, 255], "result": eng.student_task()}


@router.post("/quantize")
async def quantize(file: Optional[UploadFile] = File(None), bits: str = Form("5,4,3,2,1")):
    try:
        bits_list = [int(b) for b in bits.split(",") if b.strip()]
        if not bits_list:
            raise ValueError("no bit depths given")
        data = await file.read() if file else None
        img = decode_upload(data, fallback=eng.synthetic_image())
        results = eng.quantize_all(img, bits_list)
        return {
            "success": True, "shape": list(img.shape), "original": png_uri(img),
            "results": [{"bits": r["bits"], "levels": r["levels"], "levels_used": r["levels_used"],
                         "psnr": r["psnr"], "image": png_uri(r["image"])} for r in results],
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
