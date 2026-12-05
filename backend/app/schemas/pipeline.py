from datetime import datetime
from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field


class ReviewerRole(str, Enum):
    RECRUITER = "recruiter"
    HIRING_MANAGER = "hiring_manager"
    INTERVIEWER = "interviewer"


class NoteVisibility(str, Enum):
    INTERNAL = "internal"
    CANDIDATE_VISIBLE = "candidate_visible"


class Recommendation(str, Enum):
    STRONG_YES = "strong_yes"
    YES = "yes"
    NEUTRAL = "neutral"
    NO = "no"
    STRONG_NO = "strong_no"


class PipelineStageConfig(BaseModel):
    key: str = Field(..., min_length=1, max_length=60)
    name: str = Field(..., min_length=1, max_length=80)
    order: int = Field(..., ge=0)
    is_terminal: bool = False
    sla_hours: Optional[int] = Field(None, ge=1)


class PipelineConfigUpdate(BaseModel):
    stages: List[PipelineStageConfig] = Field(..., min_length=1)


class ReviewerAssignmentCreate(BaseModel):
    user_id: Optional[str] = None
    email: Optional[str] = None
    role: ReviewerRole = ReviewerRole.INTERVIEWER


class ReviewerAssignmentResponse(BaseModel):
    user_id: str
    email: str
    full_name: str
    role: ReviewerRole
    assigned_at: datetime


class CompetencyRating(BaseModel):
    competency: str = Field(..., min_length=1, max_length=100)
    rating: int = Field(..., ge=1, le=5)
    evidence: str = Field(..., min_length=1, max_length=1000)


class ScorecardCreate(BaseModel):
    competencies: List[CompetencyRating] = Field(..., min_length=1)
    overall_recommendation: Recommendation
    summary: str = Field(..., min_length=1, max_length=2000)


class ScorecardResponse(BaseModel):
    id: str
    application_id: str
    reviewer_id: str
    reviewer_name: str
    competencies: List[CompetencyRating]
    overall_recommendation: Recommendation
    summary: str
    created_at: datetime


class ApplicationNoteCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=2000)
    visibility: NoteVisibility = NoteVisibility.INTERNAL


class ApplicationNoteResponse(BaseModel):
    id: str
    application_id: str
    author_id: str
    author_name: str
    content: str
    visibility: NoteVisibility
    created_at: datetime


class PipelineTaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    assignee_id: Optional[str] = None
    due_date: Optional[datetime] = None
    interview_plan: Optional[str] = Field(None, max_length=1000)


class PipelineTaskUpdate(BaseModel):
    status: str = Field(..., pattern="^(pending|completed)$")


class PipelineTaskResponse(BaseModel):
    id: str
    application_id: str
    title: str
    assignee_id: Optional[str] = None
    assignee_name: Optional[str] = None
    due_date: Optional[datetime] = None
    interview_plan: Optional[str] = None
    status: str
    created_by: str
    created_at: datetime


class StageTransitionRequest(BaseModel):
    target_stage: str = Field(..., min_length=1, max_length=60)
    expected_version: Optional[int] = Field(None, ge=0)
    note: Optional[str] = Field(None, max_length=500)


class AuditEventResponse(BaseModel):
    id: str
    application_id: str
    event_type: str
    actor_id: str
    actor_name: str
    from_stage: Optional[str] = None
    to_stage: Optional[str] = None
    details: Optional[str] = None
    created_at: datetime
