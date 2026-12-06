from datetime import datetime
from enum import Enum
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, HttpUrl
from bson import ObjectId


class ResumeProcessingStatus(str, Enum):
    QUEUED = "queued"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    RETRY = "retry"


class ResumeFileType(str, Enum):
    PDF = "pdf"
    DOCX = "docx"
    DOC = "doc"


class ConsentStatus(str, Enum):
    PENDING = "pending"
    GRANTED = "granted"
    REVOKED = "revoked"


class ResumeDocumentBase(BaseModel):
    original_filename: str
    file_size: int
    file_type: ResumeFileType
    storage_key: str
    mime_type: str
    checksum: str


class ResumeDocumentCreate(ResumeDocumentBase):
    candidate_id: str
    consent_status: ConsentStatus = ConsentStatus.PENDING
    retention_days: int = 365


class ResumeDocumentUpdate(BaseModel):
    processing_status: Optional[ResumeProcessingStatus] = None
    extracted_text: Optional[str] = None
    extracted_fields: Optional[Dict[str, Any]] = None
    parsing_error: Optional[str] = None
    retry_count: Optional[int] = None
    consent_status: Optional[ConsentStatus] = None
    retention_days: Optional[int] = None
    deletion_scheduled_at: Optional[datetime] = None
    is_deleted: Optional[bool] = None
    ocr_applied: Optional[bool] = None
    ocr_language: Optional[str] = None


class ResumeDocumentResponse(ResumeDocumentBase):
    id: str
    candidate_id: str
    processing_status: ResumeProcessingStatus
    extracted_text: Optional[str] = None
    extracted_fields: Optional[Dict[str, Any]] = None
    parsing_error: Optional[str] = None
    retry_count: int = 0
    consent_status: ConsentStatus
    retention_days: int
    created_at: datetime
    updated_at: datetime
    deletion_scheduled_at: Optional[datetime] = None
    is_deleted: bool = False
    ocr_applied: bool = False
    ocr_language: Optional[str] = None
    malware_scan_status: Optional[str] = None
    malware_scan_result: Optional[str] = None
    malware_scanned_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class ResumeParsedFields(BaseModel):
    full_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    professional_summary: Optional[str] = None
    skills: List[str] = Field(default_factory=list)
    experience: List[Dict[str, Any]] = Field(default_factory=list)
    education: List[Dict[str, Any]] = Field(default_factory=list)
    certifications: List[str] = Field(default_factory=list)
    languages: List[str] = Field(default_factory=list)
    projects: List[Dict[str, Any]] = Field(default_factory=list)


class ResumeReviewRequest(BaseModel):
    corrected_fields: ResumeParsedFields
    confirm_accuracy: bool = True


class ResumeConsentRequest(BaseModel):
    consent_granted: bool
    consent_version: str = "1.0"
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None


class ResumeExportRequest(BaseModel):
    include_raw_text: bool = False
    include_parsed_fields: bool = True
    format: str = "json"


class ResumeDeleteRequest(BaseModel):
    confirm_deletion: bool = True
    reason: Optional[str] = None


class ResumeUploadResponse(BaseModel):
    document_id: str
    storage_key: str
    upload_url: str
    status: ResumeProcessingStatus
    message: str


class ResumeListResponse(BaseModel):
    documents: List[ResumeDocumentResponse]
    total: int
    page: int
    page_size: int


class MalwareScanResult(BaseModel):
    status: str
    result: str
    scanned_at: datetime
    details: Optional[Dict[str, Any]] = None