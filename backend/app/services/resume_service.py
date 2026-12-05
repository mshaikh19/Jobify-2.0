import os
import hashlib
import uuid
import logging
import subprocess
import tempfile
import shutil
from datetime import datetime, timezone, timedelta
from typing import Optional, Dict, Any, List, Tuple, BinaryIO
from pathlib import Path
from bson import ObjectId

from app.core.config import settings
from app.core.database import db
from app.schemas.resume import (
    ResumeDocumentCreate,
    ResumeDocumentUpdate,
    ResumeDocumentResponse,
    ResumeListResponse,
    ResumeProcessingStatus,
    ResumeFileType,
    ConsentStatus,
    ResumeParsedFields,
    MalwareScanResult,
)

logger = logging.getLogger("jobify.resume_service")


class ResumeService:
    def __init__(self):
        self.storage_dir = Path(settings.RESUME_STORAGE_DIR)
        self.storage_dir.mkdir(parents=True, exist_ok=True)
        self.max_file_size = settings.MAX_RESUME_FILE_SIZE
        self.allowed_mime_types = settings.ALLOWED_RESUME_MIME_TYPES
        self.allowed_extensions = settings.ALLOWED_RESUME_EXTENSIONS
        self.max_retry_count = settings.RESUME_MAX_RETRY_COUNT
        self.processing_timeout = settings.RESUME_PROCESSING_TIMEOUT_SECONDS

    def _generate_storage_key(self, original_filename: str) -> str:
        """Generate a secure, unique storage key for the file."""
        ext = Path(original_filename).suffix.lower()
        unique_id = uuid.uuid4().hex
        timestamp = datetime.now(timezone.utc).strftime("%Y%m%d")
        return f"{timestamp}/{unique_id}{ext}"

    def _get_file_type(self, filename: str) -> ResumeFileType:
        """Determine file type from extension."""
        ext = Path(filename).suffix.lower()
        if ext == ".pdf":
            return ResumeFileType.PDF
        elif ext == ".docx":
            return ResumeFileType.DOCX
        elif ext == ".doc":
            return ResumeFileType.DOC
        raise ValueError(f"Unsupported file extension: {ext}")

    def _validate_file_signature(self, content: bytes, file_type: ResumeFileType) -> bool:
        """Validate file signature (magic bytes) matches expected type."""
        if file_type == ResumeFileType.PDF:
            return content.startswith(b"%PDF")
        elif file_type == ResumeFileType.DOCX:
            return content.startswith(b"PK\x03\x04")  # ZIP-based format
        elif file_type == ResumeFileType.DOC:
            return content.startswith(b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1")  # OLE compound document
        return False

    def _calculate_checksum(self, content: bytes) -> str:
        """Calculate SHA-256 checksum of file content."""
        return hashlib.sha256(content).hexdigest()

    async def _scan_for_malware(self, file_path: Path) -> MalwareScanResult:
        """Scan file for malware. Placeholder implementation."""
        if not settings.MALWARE_SCAN_ENABLED:
            return MalwareScanResult(
                status="skipped",
                result="clean",
                scanned_at=datetime.now(timezone.utc),
                details={"reason": "malware scanning disabled"}
            )

        try:
            result = subprocess.run(
                [settings.MALWARE_SCAN_COMMAND, str(file_path)],
                capture_output=True,
                text=True,
                timeout=60
            )
            
            is_clean = result.returncode == 0
            return MalwareScanResult(
                status="completed",
                result="clean" if is_clean else "infected",
                scanned_at=datetime.now(timezone.utc),
                details={
                    "scanner": settings.MALWARE_SCAN_COMMAND,
                    "return_code": result.returncode,
                    "stdout": result.stdout[:1000] if result.stdout else None,
                    "stderr": result.stderr[:1000] if result.stderr else None,
                }
            )
        except subprocess.TimeoutExpired:
            return MalwareScanResult(
                status="timeout",
                result="unknown",
                scanned_at=datetime.now(timezone.utc),
                details={"error": "scan timed out"}
            )
        except FileNotFoundError:
            return MalwareScanResult(
                status="error",
                result="unknown",
                scanned_at=datetime.now(timezone.utc),
                details={"error": f"scanner '{settings.MALWARE_SCAN_COMMAND}' not found"}
            )
        except Exception as e:
            return MalwareScanResult(
                status="error",
                result="unknown",
                scanned_at=datetime.now(timezone.utc),
                details={"error": str(e)}
            )

    async def _extract_text_from_pdf(self, file_path: Path) -> Tuple[str, bool]:
        """Extract text from PDF using pdfplumber. Returns (text, needs_ocr)."""
        import pdfplumber
        
        text = ""
        needs_ocr = False
        
        try:
            with pdfplumber.open(file_path) as pdf:
                for page in pdf.pages:
                    page_text = page.extract_text()
                    if page_text:
                        text += page_text + "\n"
                    else:
                        needs_ocr = True
        except Exception as e:
            logger.error(f"PDF extraction failed: {e}")
            raise
        
        return text.strip(), needs_ocr

    async def _extract_text_from_docx(self, file_path: Path) -> str:
        """Extract text from DOCX using python-docx."""
        import docx
        
        try:
            doc = docx.Document(file_path)
            text = "\n".join(p.text for p in doc.paragraphs)
            return text.strip()
        except Exception as e:
            logger.error(f"DOCX extraction failed: {e}")
            raise

    async def _extract_text_from_doc(self, file_path: Path) -> str:
        """Extract text from legacy DOC using python-docx2txt or antiword."""
        try:
            import docx2txt
            text = docx2txt.process(str(file_path))
            return text.strip() if text else ""
        except ImportError:
            try:
                result = subprocess.run(
                    ["antiword", str(file_path)],
                    capture_output=True,
                    text=True,
                    timeout=30
                )
                return result.stdout.strip()
            except FileNotFoundError:
                raise ValueError("DOC parsing requires docx2txt or antiword installed")

    async def _perform_ocr(self, file_path: Path, language: str = None) -> str:
        """Perform OCR on scanned PDF using pytesseract and pdf2image."""
        if not settings.OCR_ENABLED:
            raise ValueError("OCR is not enabled")
        
        language = language or settings.OCR_LANGUAGE
        
        try:
            from pdf2image import convert_from_path
            import pytesseract
        except ImportError:
            raise ValueError("OCR requires pdf2image and pytesseract installed")
        
        try:
            images = convert_from_path(
                file_path,
                dpi=settings.OCR_DPI,
                fmt="png"
            )
            
            text = ""
            for image in images:
                page_text = pytesseract.image_to_string(image, lang=language)
                text += page_text + "\n"
            
            return text.strip()
        except Exception as e:
            logger.error(f"OCR failed: {e}")
            raise

    async def _parse_extracted_text(self, text: str) -> ResumeParsedFields:
        """Parse extracted text into structured fields using AI or regex."""
        if not text:
            return ResumeParsedFields()
        
        try:
            from app.api.v1.ai import extract_resume_fields
            return await extract_resume_fields(text)
        except Exception:
            pass
        
        return self._parse_with_regex(text)

    def _parse_with_regex(self, text: str) -> ResumeParsedFields:
        """Fallback regex-based parsing."""
        import re
        
        fields = ResumeParsedFields()
        
        # Extract name (look for "Name:" or first line that looks like a name)
        name_match = re.search(r'(?:^|\n)\s*Name\s*[:]\s*([^\n]+)', text, re.IGNORECASE)
        if not name_match:
            name_match = re.search(r'(?:^|\n)\s*([A-Z][a-z]+\s+[A-Z][a-z]+)', text)
        if name_match:
            fields.full_name = name_match.group(1).strip()
        
        email_match = re.search(r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b', text)
        if email_match:
            fields.email = email_match.group()
        
        phone_match = re.search(r'(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}', text)
        if phone_match:
            fields.phone = phone_match.group()
        
        linkedin_match = re.search(r'linkedin\.com/in/[\w-]+', text, re.IGNORECASE)
        if linkedin_match:
            fields.linkedin_url = f"https://{linkedin_match.group()}"
        
        github_match = re.search(r'github\.com/[\w-]+', text, re.IGNORECASE)
        if github_match:
            fields.github_url = f"https://{github_match.group()}"
        
        # Extract location
        location_match = re.search(r'(?:^|\n)\s*(?:Location|Address|City)\s*[:]\s*([^\n]+)', text, re.IGNORECASE)
        if location_match:
            fields.location = location_match.group(1).strip()
        
        # Extract professional summary
        summary_match = re.search(r'(?:^|\n)\s*(?:Summary|Profile|Objective)\s*[:]\s*([^\n]+(?:\n[^\n]+)*?)(?:\n\s*(?:Experience|Education|Skills|Projects)|\Z)', text, re.IGNORECASE)
        if summary_match:
            fields.professional_summary = summary_match.group(1).strip()
        
        skill_keywords = [
            "python", "javascript", "java", "react", "node", "sql", "aws", "docker",
            "kubernetes", "git", "html", "css", "typescript", "go", "rust", "c++",
            "machine learning", "data analysis", "project management", "agile",
            "leadership", "communication", "problem solving"
        ]
        
        text_lower = text.lower()
        for skill in skill_keywords:
            if skill.lower() in text_lower:
                fields.skills.append(skill.title())
        
        return fields

    async def upload_resume(
        self,
        candidate_id: str,
        file_content: bytes,
        original_filename: str,
        mime_type: str,
        consent_granted: bool = False,
        retention_days: int = None
    ) -> ResumeDocumentResponse:
        """Upload and validate a resume file."""
        
        if len(file_content) > self.max_file_size:
            raise ValueError(f"File size exceeds maximum allowed ({self.max_file_size} bytes)")
        
        if mime_type not in self.allowed_mime_types:
            raise ValueError(f"MIME type not allowed: {mime_type}")
        
        file_type = self._get_file_type(original_filename)
        
        if not self._validate_file_signature(file_content, file_type):
            raise ValueError("File signature does not match expected type")
        
        checksum = self._calculate_checksum(file_content)
        storage_key = self._generate_storage_key(original_filename)
        file_path = self.storage_dir / storage_key
        file_path.parent.mkdir(parents=True, exist_ok=True)
        
        with open(file_path, "wb") as f:
            f.write(file_content)
        
        malware_scan = await self._scan_for_malware(file_path)
        if malware_scan.result == "infected":
            file_path.unlink(missing_ok=True)
            raise ValueError("File failed malware scan")
        
        now = datetime.now(timezone.utc)
        retention = retention_days or settings.RESUME_RETENTION_DEFAULT_DAYS
        deletion_scheduled = now + timedelta(days=retention)
        
        doc = ResumeDocumentCreate(
            candidate_id=candidate_id,
            original_filename=original_filename,
            file_size=len(file_content),
            file_type=file_type,
            storage_key=storage_key,
            mime_type=mime_type,
            checksum=checksum,
            consent_status=ConsentStatus.GRANTED if consent_granted else ConsentStatus.PENDING,
            retention_days=retention,
        )
        
        doc_dict = doc.model_dump()
        doc_dict.update({
            "processing_status": ResumeProcessingStatus.QUEUED,
            "retry_count": 0,
            "created_at": now,
            "updated_at": now,
            "deletion_scheduled_at": deletion_scheduled,
            "is_deleted": False,
            "ocr_applied": False,
            "malware_scan_status": malware_scan.status,
            "malware_scan_result": malware_scan.result,
            "malware_scanned_at": malware_scan.scanned_at,
        })
        
        result = await db.resume_documents.insert_one(doc_dict)
        doc_dict["_id"] = result.inserted_id
        
        await self._queue_processing(str(result.inserted_id))
        
        return ResumeDocumentResponse(**doc_dict, id=str(result.inserted_id))

    async def _queue_processing(self, document_id: str):
        """Queue document for async processing."""
        await db.resume_documents.update_one(
            {"_id": ObjectId(document_id)},
            {"$set": {"processing_status": ResumeProcessingStatus.QUEUED, "updated_at": datetime.now(timezone.utc)}}
        )

    async def process_resume(self, document_id: str) -> ResumeDocumentResponse:
        """Process a resume document (extract text, parse fields)."""
        
        doc = await db.resume_documents.find_one({"_id": ObjectId(document_id)})
        if not doc:
            raise ValueError("Document not found")
        
        if doc["is_deleted"]:
            raise ValueError("Document has been deleted")
        
        await db.resume_documents.update_one(
            {"_id": ObjectId(document_id)},
            {"$set": {"processing_status": ResumeProcessingStatus.PROCESSING, "updated_at": datetime.now(timezone.utc)}}
        )
        
        file_path = self.storage_dir / doc["storage_key"]
        if not file_path.exists():
            await self._mark_failed(document_id, "File not found in storage")
            raise ValueError("File not found in storage")
        
        try:
            extracted_text = ""
            needs_ocr = False
            ocr_applied = False
            ocr_language = None
            
            if doc["file_type"] == ResumeFileType.PDF:
                extracted_text, needs_ocr = await self._extract_text_from_pdf(file_path)
                if needs_ocr and settings.OCR_ENABLED:
                    try:
                        extracted_text = await self._perform_ocr(file_path)
                        ocr_applied = True
                        ocr_language = settings.OCR_LANGUAGE
                    except Exception as e:
                        logger.warning(f"OCR failed, using extracted text: {e}")
            elif doc["file_type"] == ResumeFileType.DOCX:
                extracted_text = await self._extract_text_from_docx(file_path)
            elif doc["file_type"] == ResumeFileType.DOC:
                extracted_text = await self._extract_text_from_doc(file_path)
            
            parsed_fields = await self._parse_extracted_text(extracted_text)
            
            await db.resume_documents.update_one(
                {"_id": ObjectId(document_id)},
                {"$set": {
                    "processing_status": ResumeProcessingStatus.COMPLETED,
                    "extracted_text": extracted_text,
                    "extracted_fields": parsed_fields.model_dump(),
                    "updated_at": datetime.now(timezone.utc),
                    "ocr_applied": ocr_applied,
                    "ocr_language": ocr_language,
                }}
            )
            
        except Exception as e:
            logger.error(f"Resume processing failed for {document_id}: {e}")
            await self._mark_failed(document_id, str(e))
            raise
        
        updated_doc = await db.resume_documents.find_one({"_id": ObjectId(document_id)})
        return ResumeDocumentResponse(**updated_doc, id=str(updated_doc["_id"]))

    async def _mark_failed(self, document_id: str, error: str):
        """Mark document as failed and increment retry count."""
        
        doc = await db.resume_documents.find_one({"_id": ObjectId(document_id)})
        retry_count = doc.get("retry_count", 0) + 1
        
        if retry_count >= self.max_retry_count:
            status = ResumeProcessingStatus.FAILED
        else:
            status = ResumeProcessingStatus.RETRY
        
        await db.resume_documents.update_one(
            {"_id": ObjectId(document_id)},
            {"$set": {
                "processing_status": status,
                "parsing_error": error,
                "retry_count": retry_count,
                "updated_at": datetime.now(timezone.utc),
            }}
        )

    async def retry_processing(self, document_id: str) -> ResumeDocumentResponse:
        """Retry processing a failed document."""
        
        doc = await db.resume_documents.find_one({"_id": ObjectId(document_id)})
        if not doc:
            raise ValueError("Document not found")
        
        if doc["processing_status"] not in [ResumeProcessingStatus.FAILED, ResumeProcessingStatus.RETRY]:
            raise ValueError("Document is not in a retryable state")
        
        return await self.process_resume(document_id)

    async def get_resume(self, document_id: str, candidate_id: str = None) -> ResumeDocumentResponse:
        """Get resume document by ID."""
        
        query = {"_id": ObjectId(document_id)}
        if candidate_id:
            query["candidate_id"] = candidate_id
        
        doc = await db.resume_documents.find_one(query)
        if not doc:
            raise ValueError("Document not found")
        
        return ResumeDocumentResponse(**doc, id=str(doc["_id"]))

    async def list_resumes(
        self,
        candidate_id: str,
        page: int = 1,
        page_size: int = 20,
        include_deleted: bool = False
    ) -> ResumeListResponse:
        """List resumes for a candidate."""
        query = {"candidate_id": candidate_id}
        if not include_deleted:
            query["is_deleted"] = False
        
        total = await db.resume_documents.count_documents(query)
        cursor = db.resume_documents.find(query).sort("created_at", -1).skip((page - 1) * page_size).limit(page_size)
        
        documents = []
        async for doc in cursor:
            documents.append(ResumeDocumentResponse(**doc, id=str(doc["_id"])))
        
        return ResumeListResponse(
            documents=documents,
            total=total,
            page=page,
            page_size=page_size
        )

    async def update_resume_fields(
        self,
        document_id: str,
        candidate_id: str,
        corrected_fields: ResumeParsedFields
    ) -> ResumeDocumentResponse:
        """Update parsed fields with candidate corrections."""
        
        doc = await db.resume_documents.find_one({"_id": ObjectId(document_id), "candidate_id": candidate_id})
        if not doc:
            raise ValueError("Document not found")
        
        if doc["is_deleted"]:
            raise ValueError("Document has been deleted")
        
        current_fields = doc.get("extracted_fields", {})
        merged_fields = {**current_fields, **corrected_fields.model_dump(exclude_unset=True)}
        
        await db.resume_documents.update_one(
            {"_id": ObjectId(document_id)},
            {"$set": {
                "extracted_fields": merged_fields,
                "updated_at": datetime.now(timezone.utc),
            }}
        )
        
        updated_doc = await db.resume_documents.find_one({"_id": ObjectId(document_id)})
        return ResumeDocumentResponse(**updated_doc, id=str(updated_doc["_id"]))

    async def update_consent(
        self,
        document_id: str,
        candidate_id: str,
        consent_granted: bool,
        consent_version: str = None,
        ip_address: str = None,
        user_agent: str = None
    ) -> ResumeDocumentResponse:
        """Update consent status for a resume."""
        
        doc = await db.resume_documents.find_one({"_id": ObjectId(document_id), "candidate_id": candidate_id})
        if not doc:
            raise ValueError("Document not found")
        
        if doc["is_deleted"]:
            raise ValueError("Document has been deleted")
        
        consent_status = ConsentStatus.GRANTED if consent_granted else ConsentStatus.REVOKED
        version = consent_version or settings.CONSENT_VERSION
        
        await db.resume_documents.update_one(
            {"_id": ObjectId(document_id)},
            {"$set": {
                "consent_status": consent_status,
                "consent_version": version,
                "consent_ip": ip_address,
                "consent_user_agent": user_agent,
                "consent_updated_at": datetime.now(timezone.utc),
                "updated_at": datetime.now(timezone.utc),
            }}
        )
        
        updated_doc = await db.resume_documents.find_one({"_id": ObjectId(document_id)})
        return ResumeDocumentResponse(**updated_doc, id=str(updated_doc["_id"]))

    async def export_resume(
        self,
        document_id: str,
        candidate_id: str,
        include_raw_text: bool = False,
        include_parsed_fields: bool = True,
        format: str = "json"
    ) -> Dict[str, Any]:
        """Export resume data for data portability."""
        
        doc = await db.resume_documents.find_one({"_id": ObjectId(document_id), "candidate_id": candidate_id})
        if not doc:
            raise ValueError("Document not found")
        
        if doc["is_deleted"]:
            raise ValueError("Document has been deleted")
        
        export_data = {
            "document_id": str(doc["_id"]),
            "original_filename": doc["original_filename"],
            "file_size": doc["file_size"],
            "file_type": doc["file_type"],
            "mime_type": doc["mime_type"],
            "checksum": doc["checksum"],
            "created_at": doc["created_at"].isoformat() if doc.get("created_at") else None,
            "updated_at": doc["updated_at"].isoformat() if doc.get("updated_at") else None,
            "processing_status": doc["processing_status"],
            "consent_status": doc["consent_status"],
            "retention_days": doc["retention_days"],
            "deletion_scheduled_at": doc["deletion_scheduled_at"].isoformat() if doc.get("deletion_scheduled_at") else None,
            "ocr_applied": doc.get("ocr_applied", False),
            "ocr_language": doc.get("ocr_language"),
            "malware_scan_status": doc.get("malware_scan_status"),
            "malware_scan_result": doc.get("malware_scan_result"),
            "malware_scanned_at": doc["malware_scanned_at"].isoformat() if doc.get("malware_scanned_at") else None,
        }
        
        if include_raw_text and doc.get("extracted_text"):
            export_data["extracted_text"] = doc["extracted_text"]
        
        if include_parsed_fields and doc.get("extracted_fields"):
            export_data["extracted_fields"] = doc["extracted_fields"]
        
        return export_data

    async def delete_resume(
        self,
        document_id: str,
        candidate_id: str,
        confirm: bool = True,
        reason: str = None
    ) -> bool:
        """Soft delete a resume document."""
        
        if not confirm:
            raise ValueError("Deletion must be confirmed")
        
        doc = await db.resume_documents.find_one({"_id": ObjectId(document_id), "candidate_id": candidate_id})
        if not doc:
            raise ValueError("Document not found")
        
        if doc["is_deleted"]:
            raise ValueError("Document already deleted")
        
        file_path = self.storage_dir / doc["storage_key"]
        if file_path.exists():
            file_path.unlink()
        
        await db.resume_documents.update_one(
            {"_id": ObjectId(document_id)},
            {"$set": {
                "is_deleted": True,
                "deletion_reason": reason,
                "deleted_at": datetime.now(timezone.utc),
                "updated_at": datetime.now(timezone.utc),
            }}
        )
        
        return True

    async def schedule_deletion(self, document_id: str, candidate_id: str, retention_days: int) -> ResumeDocumentResponse:
        """Schedule or reschedule deletion."""
        
        doc = await db.resume_documents.find_one({"_id": ObjectId(document_id), "candidate_id": candidate_id})
        if not doc:
            raise ValueError("Document not found")
        
        if doc["is_deleted"]:
            raise ValueError("Document has been deleted")
        
        deletion_scheduled = datetime.now(timezone.utc) + timedelta(days=retention_days)
        
        await db.resume_documents.update_one(
            {"_id": ObjectId(document_id)},
            {"$set": {
                "retention_days": retention_days,
                "deletion_scheduled_at": deletion_scheduled,
                "updated_at": datetime.now(timezone.utc),
            }}
        )
        
        updated_doc = await db.resume_documents.find_one({"_id": ObjectId(document_id)})
        return ResumeDocumentResponse(**updated_doc, id=str(updated_doc["_id"]))

    async def create_backup(self, document_id: str) -> str:
        """Create a backup copy of the resume file."""
        if not settings.BACKUP_ENABLED:
            raise ValueError("Backup is not enabled")
        
        doc = await db.resume_documents.find_one({"_id": ObjectId(document_id)})
        if not doc:
            raise ValueError("Document not found")
        
        source_path = self.storage_dir / doc["storage_key"]
        if not source_path.exists():
            raise ValueError("Source file not found")
        
        backup_dir = Path(settings.BACKUP_STORAGE_PATH)
        backup_dir.mkdir(parents=True, exist_ok=True)
        
        timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
        backup_name = f"{timestamp}_{doc['storage_key'].replace('/', '_')}"
        backup_path = backup_dir / backup_name
        
        shutil.copy2(source_path, backup_path)
        
        await db.resume_documents.update_one(
            {"_id": ObjectId(document_id)},
            {"$set": {
                "backup_path": str(backup_path),
                "backup_created_at": datetime.now(timezone.utc),
                "updated_at": datetime.now(timezone.utc),
            }}
        )
        
        return str(backup_path)


resume_service = ResumeService()