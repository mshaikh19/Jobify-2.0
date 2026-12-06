from datetime import datetime
from enum import Enum
from typing import List, Literal, Optional

from pydantic import BaseModel, Field, model_validator


class ApplicationStatus(str, Enum):
    APPLIED = "applied"
    REVIEWED = "reviewed"
    INTERVIEWING = "interviewing"
    ACCEPTED = "accepted"
    REJECTED = "rejected"
    WITHDRAWN = "withdrawn"


STATUS_LABELS = {
    ApplicationStatus.APPLIED.value: "Applied",
    ApplicationStatus.REVIEWED.value: "Under review",
    ApplicationStatus.INTERVIEWING.value: "Interviewing",
    ApplicationStatus.ACCEPTED.value: "Offer extended",
    ApplicationStatus.REJECTED.value: "Not selected",
    ApplicationStatus.WITHDRAWN.value: "Withdrawn",
}


class ScreeningAnswer(BaseModel):
    question_id: str = Field(..., min_length=1, max_length=50)
    answer: str = Field(..., max_length=1000)


class ApplicationCreate(BaseModel):
    job_id: str
    requisition_id: Optional[str] = None  # Alias for job_id, links to the requisition
    resume_url: Optional[str] = None
    cover_letter: Optional[str] = None
    screening_answers: List[ScreeningAnswer] = Field(default_factory=list)


class ApplicationStatusUpdate(BaseModel):
    status: ApplicationStatus
    # Candidate-visible note attached to the stage change. Never use this for
    # internal deliberation; private notes must go to `internal_note`.
    note: Optional[str] = Field(None, max_length=1000)
    internal_note: Optional[str] = Field(None, max_length=2000)
    # Optional configured InterviewStage name for requisitions that list stages.
    stage_name: Optional[str] = Field(None, max_length=100)
    # Optional configured InterviewStage ID for requisitions that list stages.
    stage_id: Optional[str] = Field(None, max_length=100)
    # Legacy field kept for clients that still send recruiter_notes.
    recruiter_notes: Optional[str] = Field(None, max_length=2000)


class StatusEventPublic(BaseModel):
    """Candidate-safe view of one stage change. No internal notes."""
    id: str
    status: ApplicationStatus
    event_type: str = "status_change"  # "status_change" | "withdrawal"
    at: datetime
    actor_role: Optional[str] = None
    note: Optional[str] = None
    withdrawal_reason: Optional[str] = None


class StatusEventFull(StatusEventPublic):
    actor_id: Optional[str] = None
    internal_note: Optional[str] = None


class ReviewerAssignment(BaseModel):
    user_id: Optional[str] = None
    name: str = Field(..., min_length=1, max_length=100)
    email: Optional[str] = Field(None, max_length=254)
    role_label: Optional[str] = Field(None, max_length=100)


class ReviewersUpdate(BaseModel):
    reviewers: List[ReviewerAssignment] = Field(default_factory=list, max_length=10)


class EvaluationCreate(BaseModel):
    stage_name: Optional[str] = Field(None, max_length=100)
    decision: Literal["advance", "hold", "reject", "hire"]
    score: Optional[int] = Field(None, ge=1, le=5)
    # Shown to the candidate. Keep it factual and free of other candidates.
    summary_public: Optional[str] = Field(None, max_length=1000)
    # Recruiter-only. Never serialized into a candidate response.
    notes_internal: Optional[str] = Field(None, max_length=4000)


class EvaluationPublic(BaseModel):
    """The part of an evaluation the candidate may read."""
    id: str
    stage_name: Optional[str] = None
    score: Optional[int] = None
    summary: Optional[str] = None
    created_at: datetime


class EvaluationFull(EvaluationPublic):
    decision: str
    reviewer_id: Optional[str] = None
    reviewer_name: Optional[str] = None
    notes_internal: Optional[str] = None


class InterviewMode(str, Enum):
    VIDEO = "video"
    PHONE = "phone"
    ONSITE = "onsite"


class InterviewStatus(str, Enum):
    PROPOSED = "proposed"      # waiting for the candidate to pick a time
    SCHEDULED = "scheduled"
    COMPLETED = "completed"
    DECLINED = "declined"
    CANCELLED = "cancelled"


class InterviewCreate(BaseModel):
    stage_name: Optional[str] = Field(None, max_length=100)
    # When omitted the interview is an availability request (status=proposed).
    scheduled_at: Optional[datetime] = None
    duration_minutes: int = Field(45, ge=5, le=480)
    mode: InterviewMode = InterviewMode.VIDEO
    location: Optional[str] = Field(None, max_length=500)
    interviewer_names: List[str] = Field(default_factory=list, max_length=10)
    # Candidate-visible instructions. Internal prep notes stay in evaluations.
    note: Optional[str] = Field(None, max_length=1000)

    @model_validator(mode="after")
    def validate_interviewers(self):
        self.interviewer_names = [n.strip() for n in self.interviewer_names if n and n.strip()]
        return self


class InterviewUpdate(BaseModel):
    scheduled_at: Optional[datetime] = None
    duration_minutes: Optional[int] = Field(None, ge=5, le=480)
    mode: Optional[InterviewMode] = None
    location: Optional[str] = Field(None, max_length=500)
    interviewer_names: Optional[List[str]] = None
    note: Optional[str] = Field(None, max_length=1000)
    status: Optional[InterviewStatus] = None
    cancel_reason: Optional[str] = Field(None, max_length=500)


class InterviewRespond(BaseModel):
    action: Literal["accept", "decline", "propose"]
    # Required for "propose": one or more candidate-supplied slots.
    slots: List[datetime] = Field(default_factory=list, max_length=10)
    message: Optional[str] = Field(None, max_length=1000)

    @model_validator(mode="after")
    def validate_proposal(self):
        if self.action == "propose" and not self.slots:
            raise ValueError("Propose at least one availability slot.")
        if self.action == "accept" and self.slots:
            raise ValueError("Accept does not take availability slots.")
        return self


class InterviewResponse(BaseModel):
    id: str
    stage_name: Optional[str] = None
    status: InterviewStatus
    scheduled_at: Optional[datetime] = None
    duration_minutes: int
    mode: InterviewMode
    location: Optional[str] = None
    interviewer_names: List[str] = Field(default_factory=list)
    note: Optional[str] = None
    candidate_slots: List[datetime] = Field(default_factory=list)
    candidate_message: Optional[str] = None
    reminder_at: Optional[datetime] = None
    reminder_due: bool = False
    action_required: bool = False
    cancel_reason: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class NextStep(BaseModel):
    """Role-safe instruction shown to the candidate or the recruiter."""
    action_required: bool = False
    label: str
    detail: Optional[str] = None
    due_at: Optional[datetime] = None


class ApplicationBase(BaseModel):
    id: str
    job_id: str
    requisition_id: Optional[str] = None  # Links to the requisition (job)
    job_title: str
    company_name: str
    status: ApplicationStatus
    current_stage: ApplicationStatus
    current_stage_name: Optional[str] = None
    current_stage_id: Optional[str] = None  # References job.interview_stages[].name
    seeker_id: str
    seeker_name: str
    seeker_email: str
    resume_url: Optional[str] = None
    cover_letter: Optional[str] = None
    screening_answers: List[ScreeningAnswer] = Field(default_factory=list)
    applied_at: datetime
    created_at: datetime
    updated_at: datetime
    withdrawn_at: Optional[datetime] = None
    withdrawal_reason: Optional[str] = None
    retention_until: Optional[datetime] = None
    next_step: NextStep
    interviews: List[InterviewResponse] = Field(default_factory=list)


class ApplicationResponse(ApplicationBase):
    """Candidate-safe application: no reviewer identities, internal notes,
    evaluations, or legacy `recruiter_notes`."""
    status_history: List[StatusEventPublic] = Field(default_factory=list)
    feedback: List[EvaluationPublic] = Field(default_factory=list)


class RecruiterApplicationResponse(ApplicationBase):
    """Recruiter view of the same record. Adds internal-only fields."""
    status_history: List[StatusEventFull] = Field(default_factory=list)
    feedback: List[EvaluationFull] = Field(default_factory=list)
    reviewers: List[ReviewerAssignment] = Field(default_factory=list)
    recruiter_notes: Optional[str] = None
