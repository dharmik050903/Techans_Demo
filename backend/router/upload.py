from fastapi import APIRouter, UploadFile, File, Form
from typing import Optional

router = APIRouter()


@router.post("/upload")
async def upload_file(
    file: UploadFile = File(...),
    query: Optional[str] = Form(None),
):
    # File is accepted and acknowledged; processing happens in /analyze
    return {
        "status": "uploaded",
        "filename": file.filename,
        "size": file.size,
        "query": query,
    }
