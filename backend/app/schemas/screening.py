"""Screening schemas for AI-assisted candidate evaluation."""

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Literal, Optional
from uuid import uuid4

from pydantic import BaseModel, Field


class ScreeningReportStatus(str, Enum):
    """Status of a screening report."""
    PENDING = "pending"
    GENERATING = "generating"
    COMPLETED = "completed"
    FAILED = "failed"
    OVERRIDDEN = "overridden"


class ScreeningTrigger(str, Enum):
    """What triggered the screening."""
    APPLICATION_SUBMITTED = "application_submitted"
    MANUAL_REVIEW = "manual_review"
    REGENERATE = "regenerate"


class ScreeningQuestionResponse(BaseModel):
    """A candidate's response to a screening question."""
    question_id: str
    question: str
    answer: str
    question_type: str


class ScreeningRubricCriterion(BaseModel):
    """A single criterion in the screening rubric."""
    name: str = Field(..., min_length=1, max_length=100)
    description: str = Field(..., max_length=500)
    weight: float = Field(..., ge=0.0, le=1.0)
    required: bool = False


class ScreeningRubric(BaseModel):
    """Structured rubric for evaluating candidate responses."""
    criteria: List[ScreeningRubricCriterion] = Field(default_factory=list)
    passing_score: float = Field(default=0.6, ge=0.0, le=1.0)


class AIModelConfig(BaseModel):
    """Configuration for the AI model used in screening."""
    provider: Literal["google", "openai", "anthropic"] = "google"
    model_name: str = "gemini-3.5-flash-lite"
    temperature: float = Field(default=0.1, ge=0.0, le=1.0)
    max_tokens: int = Field(default=2048, ge=1, le=8192)
    timeout_seconds: int = Field(default=30, ge=5, le=120)
    max_retries: int = Field(default=2, ge=0, le=5)
    max_cost_usd: float = Field(default=0.05, ge=0.0, le=1.0)


class AIScreeningRequest(BaseModel):
    """Request to generate an AI screening report."""
    application_id: str
    job_id: str
    candidate_id: str
    candidate_responses: List[ScreeningQuestionResponse]
    job_description: str
    screening_questions: List[Dict[str, Any]]
    rubric: Optional[ScreeningRubric] = None
    ai_model_config: Optional[AIModelConfig] = None
    trigger: ScreeningTrigger = ScreeningTrigger.APPLICATION_SUBMITTED
    dedupe_key: Optional[str] = None


class ScreeningObservation(BaseModel):
    """A single observation in the screening report."""
    criterion: str
    observation: str
    evidence: List[str] = Field(default_factory=list)
    score: float = Field(..., ge=0.0, le=1.0)
    confidence: float = Field(..., ge=0.0, le=1.0)
    evidence_quotes: List[str] = Field(default_factory=list)


class UnansweredArea(BaseModel):
    """An area where the candidate didn't provide sufficient information."""
    topic: str
    reason: str
    suggested_follow_up: Optional[str] = None


class AIScreeningReport(BaseModel):
    """The complete AI screening report."""
    id: str = Field(default_factory=lambda: uuid4().hex[:12])
    application_id: str
    job_id: str
    candidate_id: str
    status: ScreeningReportStatus = ScreeningReportStatus.PENDING
    trigger: ScreeningTrigger = ScreeningTrigger.APPLICATION_SUBMITTED
    reviewed_at: Optional[datetime] = None
    reviewed_by: Optional[str] = None
    review_outcome: Optional[Literal["approved", "rejected", "overridden"]] = None
    review_notes: Optional[str] = None
    ai_model_config: AIModelConfig = Field(default_factory=AIModelConfig)
    prompt_version: str = "1.0"
    prompt_hash: Optional[str] = None
    responses_analyzed: int = 0
    total_questions: int = 0
    observations: List[ScreeningObservation] = Field(default_factory=list)
    unanswered_areas: List[UnansweredArea] = Field(default_factory=list)
    overall_score: float = Field(default=0.0, ge=0.0, le=1.0)
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    recommendation: Literal["advance", "hold", "reject", "review"] = "review"
    uncertainty_areas: List[str] = Field(default_factory=list)
    disclaimer: str = (
        "This report is AI-generated and should be reviewed by a human recruiter. "
        "It is not a hiring decision and should not be used as the sole basis for employment decisions."
    )
    generated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    completed_at: Optional[datetime] = None
    error: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)


class ScreeningReportOverride(BaseModel):
    """Recruiter override of an AI screening report."""
    report_id: str
    overridden_by: str
    overridden_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    overridden_fields: Dict[str, Any] = Field(default_factory=dict)
    notes: Optional[str] = None


class ScreeningReportHistoryEntry(BaseModel):
    """History entry for report regeneration."""
    id: str = Field(default_factory=lambda: uuid4().hex[:12])
    report_id: str
    application_id: Optional[str] = None
    action: Literal["generated", "regenerated", "overridden", "error_reported"]
    performed_by: str
    performed_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    changes: Dict[str, Any] = Field(default_factory=dict)
    previous_version: Optional[AIScreeningReport] = None


class ScreeningReportResponse(BaseModel):
    """Response model for screening report API."""
    report: AIScreeningReport
    can_regenerate: bool = True
    can_override: bool = True


class ScreeningGenerateRequest(BaseModel):
    """Request to generate a screening report."""
    application_id: str
    force_regenerate: bool = False


class ScreeningRegenerateRequest(BaseModel):
    """Request to regenerate a screening report."""
    application_id: str
    reason: Optional[str] = None


class ScreeningOverrideRequest(BaseModel):
    """Request to override a screening report."""
    application_id: str
    overridden_fields: Dict[str, Any] = Field(default_factory=dict)
    notes: Optional[str] = None


class ScreeningErrorReportRequest(BaseModel):
    """Request to report an error in the screening report."""
    application_id: str
    error_type: Literal["hallucination", "bias", "privacy", "inaccuracy", "other"]
    description: str
    affected_field: Optional[str] = None