from datetime import datetime
from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field
from bson import ObjectId


class AuditActionCategory(str, Enum):
    """Categories of auditable actions."""
    AUTHENTICATION = "authentication"
    AUTHORIZATION = "authorization"
    DATA_ACCESS = "data_access"
    DATA_MODIFICATION = "data_modification"
    DATA_EXPORT = "data_export"
    DATA_DELETION = "data_deletion"
    STAGE_CHANGE = "stage_change"
    EVALUATION = "evaluation"
    INTERVIEW = "interview"
    AI_OPERATION = "ai_operation"
    ADMIN_ACTION = "admin_action"
    SECURITY = "security"


class AuditSeverity(str, Enum):
    """Severity levels for audit events."""
    INFO = "info"
    WARNING = "warning"
    CRITICAL = "critical"


class AuditEventBase(BaseModel):
    """Base audit event model."""
    actor_id: str
    actor_role: str
    action: str
    category: AuditActionCategory
    severity: AuditSeverity = AuditSeverity.INFO
    resource_type: Optional[str] = None
    resource_id: Optional[str] = None
    organization_id: Optional[str] = None
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)
    success: bool = True
    error_message: Optional[str] = None


class AuditEventCreate(AuditEventBase):
    """Audit event creation model."""
    pass


class AuditEventResponse(AuditEventBase):
    """Audit event response model."""
    id: str
    timestamp: datetime

    class Config:
        from_attributes = True


class AuditEventListResponse(BaseModel):
    """Paginated audit event list."""
    events: List[AuditEventResponse]
    total: int
    page: int
    page_size: int


class AuditEventFilter(BaseModel):
    """Filter for querying audit events."""
    actor_id: Optional[str] = None
    actor_role: Optional[str] = None
    action: Optional[str] = None
    category: Optional[AuditActionCategory] = None
    severity: Optional[AuditSeverity] = None
    resource_type: Optional[str] = None
    resource_id: Optional[str] = None
    organization_id: Optional[str] = None
    success: Optional[bool] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=50, ge=1, le=200)


# Predefined audit action constants for consistency
class AuditActions:
    # Authentication
    USER_LOGIN = "user_login"
    USER_LOGOUT = "user_logout"
    USER_REGISTER = "user_register"
    PASSWORD_CHANGE = "password_change"
    MFA_ENABLED = "mfa_enabled"
    MFA_DISABLED = "mfa_disabled"
    
    # Authorization
    ROLE_CHANGE = "role_change"
    PERMISSION_GRANTED = "permission_granted"
    PERMISSION_REVOKED = "permission_revoked"
    
    # Data Access
    PROFILE_VIEW = "profile_view"
    APPLICATION_VIEW = "application_view"
    RESUME_VIEW = "resume_view"
    REPORT_VIEW = "report_view"
    ANALYTICS_VIEW = "analytics_view"
    
    # Data Modification
    PROFILE_UPDATE = "profile_update"
    APPLICATION_CREATE = "application_create"
    APPLICATION_UPDATE = "application_update"
    APPLICATION_WITHDRAW = "application_withdraw"
    JOB_CREATE = "job_create"
    JOB_UPDATE = "job_update"
    JOB_STATUS_CHANGE = "job_status_change"
    
    # Data Export
    DATA_EXPORT = "data_export"
    RESUME_EXPORT = "resume_export"
    APPLICATIONS_EXPORT = "applications_export"
    ANALYTICS_EXPORT = "analytics_export"
    
    # Data Deletion
    USER_DELETE = "user_delete"
    JOB_DELETE = "job_delete"
    APPLICATION_DELETE = "application_delete"
    RESUME_DELETE = "resume_delete"
    ACCOUNT_DELETION_REQUEST = "account_deletion_request"
    
    # Stage Changes
    STAGE_CHANGE = "stage_change"
    STAGE_ADVANCE = "stage_advance"
    STAGE_REGRESS = "stage_regress"
    APPLICATION_ACCEPT = "application_accept"
    APPLICATION_REJECT = "application_reject"
    
    # Evaluations
    EVALUATION_CREATE = "evaluation_create"
    EVALUATION_UPDATE = "evaluation_update"
    SCORECARD_SUBMIT = "scorecard_submit"
    
    # Interviews
    INTERVIEW_SCHEDULE = "interview_schedule"
    INTERVIEW_RESCHEDULE = "interview_reschedule"
    INTERVIEW_CANCEL = "interview_cancel"
    INTERVIEW_COMPLETE = "interview_complete"
    INTERVIEW_FEEDBACK = "interview_feedback"
    
    # AI Operations
    AI_SCREENING_GENERATE = "ai_screening_generate"
    AI_SCREENING_OVERRIDE = "ai_screening_override"
    AI_JOB_DESCRIPTION = "ai_job_description"
    AI_SKILLS_SUGGEST = "ai_skills_suggest"
    AI_RESUME_PARSE = "ai_resume_parse"
    
    # Admin Actions
    USER_BAN = "user_ban"
    USER_UNBAN = "user_unban"
    JOB_MODERATE = "job_moderate"
    SYSTEM_CONFIG_CHANGE = "system_config_change"
    RETENTION_PURGE = "retention_purge"
    INDEX_REBUILD = "index_rebuild"
    
    # Security
    FAILED_LOGIN = "failed_login"
    SUSPICIOUS_ACTIVITY = "suspicious_activity"
    RATE_LIMIT_EXCEEDED = "rate_limit_exceeded"
    UNAUTHORIZED_ACCESS = "unauthorized_access"