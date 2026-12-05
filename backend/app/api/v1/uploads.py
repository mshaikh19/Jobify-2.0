import os
import logging
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, UploadFile, File, Depends, Query, status
from fastapi.responses import FileResponse
from bson import ObjectId
from app.schemas.user import UserRole
from app.api.deps import require_roles, get_current_user
from app.core.database import db
from app.core.config import settings
from app.services.resume_service import resume_service
from app.schemas.resume import (
    ResumeUploadResponse,
    ResumeDocumentResponse,
    ResumeListResponse,
    ResumeReviewRequest,
    ResumeConsentRequest,
    ResumeExportRequest,
    ResumeDeleteRequest,
    ResumeProcessingStatus,
    ConsentStatus,
)

logger = logging.getLogger("jobify.uploads")

router = APIRouter(prefix="/uploads", tags=["File Uploads"])

MAX_FILE_SIZE = settings.MAX_RESUME_FILE_SIZE
ALLOWED_MIME_TYPES = settings.ALLOWED_RESUME_MIME_TYPES
ALLOWED_EXTENSIONS = set(settings.ALLOWED_RESUME_EXTENSIONS)

FILE_SIGNATURES = {
    ".pdf": b"%PDF",
    ".docx": b"PK\x03\x04",
    ".doc": b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1",
}


def validate_file_signature(content: bytes, extension: str) -> bool:
    """Validate file signature matches expected type."""
    expected = FILE_SIGNATURES.get(extension.lower())
    if not expected:
        return False
    return content.startswith(expected)


@router.post("/resume", response_model=ResumeUploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_resume(
    file: UploadFile = File(...),
    consent_granted: bool = Query(False, description="Whether user consents to data processing"),
    retention_days: int = Query(None, description="Custom retention period in days"),
    current_user: dict = Depends(require_roles([UserRole.JOB_SEEKER, UserRole.ADMIN])),
):
    """Upload a resume file with validation and async processing."""
    
    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename provided")
    
    file_ext = os.path.splitext(file.filename)[1].lower()
    if file_ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid file format. Allowed formats: {', '.join(ALLOWED_EXTENSIONS)}"
        )
    
    content = await file.read()
    
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail=f"File size exceeds maximum allowed ({MAX_FILE_SIZE // (1024*1024)}MB)"
        )
    
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid MIME type. Allowed: {', '.join(ALLOWED_MIME_TYPES)}"
        )
    
    if not validate_file_signature(content, file_ext):
        raise HTTPException(
            status_code=400,
            detail="File signature does not match expected format. File may be corrupted or mislabeled."
        )
    
    try:
        document = await resume_service.upload_resume(
            candidate_id=current_user["id"],
            file_content=content,
            original_filename=file.filename,
            mime_type=file.content_type,
            consent_granted=consent_granted,
            retention_days=retention_days,
        )
        
        return ResumeUploadResponse(
            document_id=document.id,
            storage_key=document.storage_key,
            upload_url=f"/api/v1/uploads/resume/{document.id}/download",
            status=document.processing_status,
            message="Resume uploaded successfully. Processing started in background."
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Resume upload failed: {e}")
        raise HTTPException(status_code=500, detail="Failed to upload resume")


@router.get("/resume/{document_id}", response_model=ResumeDocumentResponse)
async def get_resume(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    """Get resume document metadata and processing status."""
    try:
        document = await resume_service.get_resume(document_id, current_user["id"])
        return document
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Failed to get resume: {e}")
        raise HTTPException(status_code=500, detail="Failed to retrieve resume")


@router.get("/resume", response_model=ResumeListResponse)
async def list_resumes(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    include_deleted: bool = Query(False),
    current_user: dict = Depends(get_current_user),
):
    """List all resumes for the current candidate."""
    try:
        return await resume_service.list_resumes(
            candidate_id=current_user["id"],
            page=page,
            page_size=page_size,
            include_deleted=include_deleted,
        )
    except Exception as e:
        logger.error(f"Failed to list resumes: {e}")
        raise HTTPException(status_code=500, detail="Failed to list resumes")


@router.get("/resume/{document_id}/download")
async def download_resume(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    """Secure download endpoint for resume files."""
    from fastapi.responses import FileResponse
    
    try:
        document = await resume_service.get_resume(document_id, current_user["id"])
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    
    if document.is_deleted:
        raise HTTPException(status_code=410, detail="Document has been deleted")
    
    file_path = os.path.join(settings.RESUME_STORAGE_DIR, document.storage_key)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="File not found in storage")
    
    return FileResponse(
        path=file_path,
        filename=document.original_filename,
        media_type=document.mime_type,
    )


@router.post("/resume/{document_id}/review", response_model=ResumeDocumentResponse)
async def review_resume(
    document_id: str,
    review: ResumeReviewRequest,
    current_user: dict = Depends(get_current_user),
):
    """Review and correct extracted resume fields."""
    try:
        document = await resume_service.update_resume_fields(
            document_id=document_id,
            candidate_id=current_user["id"],
            corrected_fields=review.corrected_fields,
        )
        return document
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Failed to update resume fields: {e}")
        raise HTTPException(status_code=500, detail="Failed to update resume fields")


@router.post("/resume/{document_id}/consent", response_model=ResumeDocumentResponse)
async def update_consent(
    document_id: str,
    consent: ResumeConsentRequest,
    current_user: dict = Depends(get_current_user),
):
    """Update consent status for resume processing."""
    try:
        document = await resume_service.update_consent(
            document_id=document_id,
            candidate_id=current_user["id"],
            consent_granted=consent.consent_granted,
            consent_version=consent.consent_version,
            ip_address=consent.ip_address,
            user_agent=consent.user_agent,
        )
        return document
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Failed to update consent: {e}")
        raise HTTPException(status_code=500, detail="Failed to update consent")


@router.post("/resume/{document_id}/retry", response_model=ResumeDocumentResponse)
async def retry_processing(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    """Retry processing a failed resume."""
    try:
        document = await resume_service.retry_processing(document_id)
        return document
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Failed to retry processing: {e}")
        raise HTTPException(status_code=500, detail="Failed to retry processing")


@router.post("/resume/{document_id}/export")
async def export_resume(
    document_id: str,
    export_req: ResumeExportRequest,
    current_user: dict = Depends(get_current_user),
):
    """Export resume data for data portability (GDPR Article 20)."""
    try:
        export_data = await resume_service.export_resume(
            document_id=document_id,
            candidate_id=current_user["id"],
            include_raw_text=export_req.include_raw_text,
            include_parsed_fields=export_req.include_parsed_fields,
            format=export_req.format,
        )
        return export_data
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Failed to export resume: {e}")
        raise HTTPException(status_code=500, detail="Failed to export resume")


@router.delete("/resume/{document_id}")
async def delete_resume(
    document_id: str,
    delete_req: ResumeDeleteRequest,
    current_user: dict = Depends(get_current_user),
):
    """Delete a resume document (soft delete with retention)."""
    if not delete_req.confirm_deletion:
        raise HTTPException(status_code=400, detail="Deletion must be confirmed")
    
    try:
        await resume_service.delete_resume(
            document_id=document_id,
            candidate_id=current_user["id"],
            confirm=delete_req.confirm_deletion,
            reason=delete_req.reason,
        )
        return {"message": "Resume deleted successfully", "document_id": document_id}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Failed to delete resume: {e}")
        raise HTTPException(status_code=500, detail="Failed to delete resume")


@router.post("/resume/{document_id}/retention", response_model=ResumeDocumentResponse)
async def update_retention(
    document_id: str,
    retention_days: int = Query(..., ge=1, le=3650, description="Retention period in days (max 10 years)"),
    current_user: dict = Depends(get_current_user),
):
    """Update retention period for a resume."""
    try:
        document = await resume_service.schedule_deletion(
            document_id=document_id,
            candidate_id=current_user["id"],
            retention_days=retention_days,
        )
        return document
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Failed to update retention: {e}")
        raise HTTPException(status_code=500, detail="Failed to update retention")


ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
AVATAR_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))), "uploads", "avatars")
os.makedirs(AVATAR_DIR, exist_ok=True)


@router.post("/avatar")
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: dict = Depends(require_roles([UserRole.JOB_SEEKER, UserRole.EMPLOYER, UserRole.ADMIN])),
):
    file_ext = os.path.splitext(file.filename)[1].lower()
    
    if file_ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid image format. Allowed formats: {', '.join(ALLOWED_IMAGE_EXTENSIONS)}"
        )
    
    content = await file.read()
    
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Avatar file size exceeds 5MB")
    
    unique_filename = f"{os.urandom(16).hex()}_{file.filename}"
    file_path = os.path.join(AVATAR_DIR, unique_filename)
    
    with open(file_path, "wb") as buffer:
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