from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class PortfolioLinkCreate(BaseModel):
    url: str = Field(..., min_length=8, max_length=500)
    title: str = Field(..., min_length=2, max_length=120)
    description: Optional[str] = Field(None, max_length=1000)
    selected_projects: List[str] = Field(default_factory=list)
    external_access_authorized: bool = False


class PortfolioLinkResponse(BaseModel):
    id: str
    candidate_id: str
    url: str
    title: str
    description: Optional[str] = None
    selected_projects: List[str] = Field(default_factory=list)
    external_access_authorized: bool
    provider: str
    repository_slug: Optional[str] = None
    provenance_note: str
    status: str
    created_at: datetime


class RubricCriterion(BaseModel):
    criterion: str
    max_points: int = Field(..., ge=1, le=100)
    description: str


class ChallengeTemplateResponse(BaseModel):
    id: str
    title: str
    description: str
    supported_languages: List[str]
    time_limit_minutes: int
    accessibility_accommodations: List[str]
    rubric: List[RubricCriterion]
    disclosure_text: str


class ChallengeSubmissionCreate(BaseModel):
    challenge_id: str = Field(..., min_length=1)
    language: str = Field(..., min_length=1, max_length=40)
    code: str = Field(..., min_length=1, max_length=20000)
    consent_accepted: bool = False
    accommodation_requested: Optional[str] = Field(None, max_length=200)


class RubricResult(BaseModel):
    criterion: str
    score: int
    max_points: int
    notes: str


class ReviewerOverrideRequest(BaseModel):
    rubric_results: List[RubricResult]
    override_reason: str = Field(..., min_length=3, max_length=500)


class ChallengeSubmissionResponse(BaseModel):
    id: str
    candidate_id: str
    challenge_id: str
    language: str
    consent_accepted: bool
    accommodation_requested: Optional[str] = None
    execution_mode: str
    host_execution: bool
    network_isolated: bool
    rubric_results: List[RubricResult]
    total_score: int
    max_score: int
    reviewer_override: Optional[dict] = None
    evidence_provenance: str
    created_at: datetime
    updated_at: datetime


class CandidateEvidenceResponse(BaseModel):
    candidate_id: str
    portfolio_links: List[PortfolioLinkResponse]
    submissions: List[ChallengeSubmissionResponse]
    signal_disclosure: str
