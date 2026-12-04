import os
import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, UploadFile, File, Depends
from bson import ObjectId
from app.schemas.user import UserRole
from app.api.deps import require_roles
from app.core.database import db

router = APIRouter(prefix="/uploads", tags=["File Uploads"])

RESUME_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))), "uploads", "resumes")
AVATAR_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))), "uploads", "avatars")
os.makedirs(RESUME_DIR, exist_ok=True)
os.makedirs(AVATAR_DIR, exist_ok=True)

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
ALLOWED_DOC_EXTENSIONS = {".pdf", ".docx", ".doc"}

@router.post("/resume")
async def upload_resume(
    file: UploadFile = File(...),
    current_user: dict = Depends(require_roles([UserRole.JOB_SEEKER, UserRole.EMPLOYER, UserRole.ADMIN]))
):
    file_ext = os.path.splitext(file.filename)[1].lower()
    
    if file_ext not in ALLOWED_DOC_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid file format. Allowed formats: {', '.join(ALLOWED_DOC_EXTENSIONS)}"
        )
        
    unique_filename = f"{uuid.uuid4().hex}_{file.filename}"
    file_path = os.path.join(RESUME_DIR, unique_filename)
    
    with open(file_path, "wb") as buffer:
        content = await file.read()
        buffer.write(content)
        
    file_url = f"/uploads/resumes/{unique_filename}"
    return {
        "filename": file.filename,
        "resume_url": file_url
    }

@router.post("/parse-resume")
async def parse_resume(
    file: UploadFile = File(...),
    current_user: dict = Depends(require_roles([UserRole.JOB_SEEKER, UserRole.EMPLOYER, UserRole.ADMIN]))
):
    file_ext = os.path.splitext(file.filename)[1].lower()
    if file_ext not in ALLOWED_DOC_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Invalid file format.")
    content = await file.read()
    text = ""
    try:
        if file_ext == ".pdf":
            import pdfplumber, io
            with pdfplumber.open(io.BytesIO(content)) as pdf:
                for page in pdf.pages:
                    text += (page.extract_text() or "") + "\n"
        elif file_ext in (".docx",):
            import docx, io
            doc = docx.Document(io.BytesIO(content))
            text = "\n".join(p.text for p in doc.paragraphs)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Parse failed: {e}")
    return {"filename": file.filename, "text": text.strip()[:5000]}
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: dict = Depends(require_roles([UserRole.JOB_SEEKER, UserRole.EMPLOYER, UserRole.ADMIN]))
):
    file_ext = os.path.splitext(file.filename)[1].lower()
    
    if file_ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid image format. Allowed formats: {', '.join(ALLOWED_IMAGE_EXTENSIONS)}"
        )
        
    unique_filename = f"{uuid.uuid4().hex}_{file.filename}"
    file_path = os.path.join(AVATAR_DIR, unique_filename)
    
    with open(file_path, "wb") as buffer:
        content = await file.read()
        buffer.write(content)
        
    file_url = f"/uploads/avatars/{unique_filename}"
    
    await db.users.update_one(
        {"_id": ObjectId(current_user["id"])},
        {"$set": {"avatar_url": file_url, "updated_at": datetime.now(timezone.utc)}}
    )
    
    return {
        "filename": file.filename,
        "avatar_url": file_url
    }
