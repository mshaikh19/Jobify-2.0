from datetime import datetime
from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class SystemHealthStatus(str, Enum):
    """System health status."""
    HEALTHY = "healthy"
    DEGRADED = "degraded"
    UNHEALTHY = "unhealthy"
    UNKNOWN = "unknown"


class ComponentHealth(BaseModel):
    """Health status for a system component."""
    name: str
    status: SystemHealthStatus
    message: Optional[str] = None
    last_check: datetime
    metadata: Dict[str, Any] = Field(default_factory=dict)


class SystemHealthResponse(BaseModel):
    """Overall system health response."""
    overall_status: SystemHealthStatus
    components: List[ComponentHealth]
    checked_at: datetime


class DatabaseIndexHealth(BaseModel):
    """Database index health."""
    collection: str
    index_name: str
    status: SystemHealthStatus
    size_bytes: Optional[int] = None
    fragmentation: Optional[float] = None
    last_rebuild: Optional[datetime] = None
    issues: List[str] = Field(default_factory=list)


class DatabaseHealthResponse(BaseModel):
    """Database health response."""
    connection_status: SystemHealthStatus
    collections: List[DatabaseIndexHealth]
    total_size_bytes: int
    checked_at: datetime


class FailedDocumentProcessing(BaseModel):
    """Failed document processing record."""
    document_id: str
    candidate_id: str
    filename: str
    error: str
    retry_count: int
    last_attempt: datetime
    status: str  # failed, retry, processing


class FailedDocumentsResponse(BaseModel):
    """Failed documents report."""
    failed_documents: List[FailedDocumentProcessing]
    total_failed: int
    total_retrying: int
    generated_at: datetime


class NotificationFailure(BaseModel):
    """Notification failure record."""
    notification_id: str
    user_id: str
    type: str
    channel: str  # email, push, in_app, websocket
    error: str
    retry_count: int
    last_attempt: datetime
    created_at: datetime


class NotificationFailuresResponse(BaseModel):
    """Notification failures report."""
    failures: List[NotificationFailure]
    total_failures: int
    by_channel: Dict[str, int]
    by_type: Dict[str, int]
    generated_at: datetime


class AbuseReport(BaseModel):
    """Abuse report model."""
    id: str
    reporter_id: str
    reporter_role: str
    reported_user_id: Optional[str] = None
    reported_resource_type: Optional[str] = None  # job, application, profile, message
    reported_resource_id: Optional[str] = None
    category: str  # spam, fraud, harassment, inappropriate_content, fake_job, discrimination
    description: str
    evidence: List[str] = Field(default_factory=list)
    status: str = "pending"  # pending, investigating, resolved, dismissed
    assigned_to: Optional[str] = None
    resolution: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    resolved_at: Optional[datetime] = None


class AbuseReportCreate(BaseModel):
    """Create abuse report request."""
    reported_user_id: Optional[str] = None
    reported_resource_type: Optional[str] = None
    reported_resource_id: Optional[str] = None
    category: str
    description: str
    evidence: List[str] = Field(default_factory=list)


class AbuseReportUpdate(BaseModel):
    """Update abuse report request."""
    status: Optional[str] = None
    assigned_to: Optional[str] = None
    resolution: Optional[str] = None


class AbuseReportsResponse(BaseModel):
    """Abuse reports list response."""
    reports: List[AbuseReport]
    total: int
    page: int
    page_size: int


class AbuseReportStats(BaseModel):
    """Abuse report statistics."""
    total_reports: int
    pending: int
    investigating: int
    resolved: int
    dismissed: int
    by_category: Dict[str, int]
    avg_resolution_time_hours: Optional[float] = None


class ModelHealth(BaseModel):
    """AI Model health status."""
    model_name: str
    provider: str
    status: SystemHealthStatus
    avg_latency_ms: Optional[float] = None
    error_rate: Optional[float] = None
    last_successful_call: Optional[datetime] = None
    last_error: Optional[str] = None
    quota_remaining: Optional[int] = None
    quota_limit: Optional[int] = None


class ModelHealthResponse(BaseModel):
    """AI Model health response."""
    models: List[ModelHealth]
    checked_at: datetime


class AdminActionRequest(BaseModel):
    """Admin action request."""
    action: str  # rebuild_index, purge_failed_docs, retry_notifications, resolve_abuse_report
    parameters: Dict[str, Any] = Field(default_factory=dict)


class AdminActionResponse(BaseModel):
    """Admin action response."""
    action: str
    success: bool
    message: str
    details: Dict[str, Any] = Field(default_factory=dict)
    executed_at: datetime