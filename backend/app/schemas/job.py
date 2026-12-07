"""Schemas for structured job requisitions.

A requisition is more than a job card: it carries the skills that drive
matching, the questions that drive screening, the stages that drive the ATS
pipeline, and the metadata that makes compensation / location claims
verifiable on the candidate-facing pages.
"""

import re
from datetime import datetime
from enum import Enum
from typing import Any, Dict, List, Optional
from uuid import uuid4

from pydantic import BaseModel, Field, field_validator, model_validator


def clean_string_list(values: Optional[List[str]]) -> List[str]:
    """Trim, drop blanks and de-duplicate (case-insensitively) a string list."""
    if not values:
        return []
    seen = set()
    cleaned: List[str] = []
    for value in values:
        item = str(value).strip()
        key = item.lower()
        if item and key not in seen:
            seen.add(key)
            cleaned.append(item)
    return cleaned


class JobType(str, Enum):
    FULL_TIME = "Full-Time"
    PART_TIME = "Part-Time"
    CONTRACT = "Contract"
    INTERNSHIP = "Internship"
    TEMPORARY = "Temporary"
    # Legacy value kept so older postings still serialise.
    REMOTE = "Remote"


class JobStatus(str, Enum):
    DRAFT = "draft"
    PUBLISHED = "published"
    PAUSED = "paused"
    CLOSED = "closed"
    # Legacy status used by documents created before lifecycle support.
    ACTIVE = "active"


class SalaryPeriod(str, Enum):
    ANNUAL = "annual"
    MONTHLY = "monthly"
    HOURLY = "hourly"


class InterviewStageType(str, Enum):
    SCREEN = "screen"
    PHONE = "phone"
    TECHNICAL = "technical"
    BEHAVIORAL = "behavioral"
    PANEL = "panel"
    TAKE_HOME = "take_home"
    OFFER = "offer"


class ScreeningQuestionType(str, Enum):
    TEXT = "text"
    YES_NO = "yes_no"
    NUMBER = "number"
    SINGLE_CHOICE = "single_choice"


class JobSort(str, Enum):
    NEWEST = "newest"
    OLDEST = "oldest"
    SALARY_DESC = "salary_desc"
    SALARY_ASC = "salary_asc"
    RELEVANCE = "relevance"


class InterviewStage(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    type: InterviewStageType = InterviewStageType.TECHNICAL
    order: int = Field(0, ge=0, le=30)
    duration_minutes: Optional[int] = Field(None, ge=5, le=480)
    description: Optional[str] = Field(None, max_length=500)
    interviewer_email: Optional[str] = Field(None, max_length=254)


class ScreeningQuestion(BaseModel):
    id: str = Field(default_factory=lambda: uuid4().hex[:12], min_length=1, max_length=50)
    question: str = Field(..., min_length=3, max_length=500)
    type: ScreeningQuestionType = ScreeningQuestionType.TEXT
    required: bool = True
    options: List[str] = Field(default_factory=list)
    knockout_answer: Optional[str] = Field(None, max_length=200)

    @model_validator(mode="after")
    def validate_options(self):
        if self.type == ScreeningQuestionType.SINGLE_CHOICE and len(self.options) < 2:
            raise ValueError("Single-choice screening questions need at least two options.")
        self.options = clean_string_list(self.options)
        return self


class HiringTeamMember(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    email: Optional[str] = Field(None, max_length=254)
    role: str = Field("Hiring manager", min_length=1, max_length=100)
    user_id: Optional[str] = None


class StatusHistoryEntry(BaseModel):
    status: JobStatus
    changed_at: datetime
    changed_by: Optional[str] = None
    note: Optional[str] = Field(None, max_length=300)


def _match_enum_alias(enum_cls: type, value: object) -> Optional[Enum]:
    """Resolve legacy lowercase / hyphenated spellings to the display label.

    Older clients and pre-section-B records stored "onsite", "mid" and friends,
    while the requisition form (and the UI) use "On-site" / "Mid level".
    """
    if not isinstance(value, str):
        return None
    token = re.sub(r"[^a-z0-9]", "", value.strip().lower())
    if not token:
        return None
    for member in enum_cls:
        names = {
            member.name.lower(),
            re.sub(r"[^a-z0-9]", "", member.value.lower()),
        }
        if token in names:
            return member
    return None


class WorkArrangement(str, Enum):
    REMOTE = "Remote"
    HYBRID = "Hybrid"
    ONSITE = "On-site"

    @classmethod
    def _missing_(cls, value: object) -> Optional["WorkArrangement"]:
        return _match_enum_alias(cls, value)


class SeniorityLevel(str, Enum):
    JUNIOR = "Junior"
    MID = "Mid level"
    SENIOR = "Senior"
    LEAD = "Lead"
    EXECUTIVE = "Executive"

    @classmethod
    def _missing_(cls, value: object) -> Optional["SeniorityLevel"]:
        return _match_enum_alias(cls, value)


class JobCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=160)
    description: str = Field(..., min_length=10, max_length=20000)
    company_name: Optional[str] = Field(None, max_length=160)
    location: str = Field(..., min_length=1, max_length=200)
    job_type: JobType = JobType.FULL_TIME
    work_arrangement: WorkArrangement = WorkArrangement.ONSITE
    seniority: SeniorityLevel = SeniorityLevel.MID
    min_experience_years: Optional[int] = Field(None, ge=0, le=60)
    max_experience_years: Optional[int] = Field(None, ge=0, le=60)
    salary_range: Optional[str] = Field(None, max_length=200)
    salary_min: Optional[float] = Field(None, ge=0)
    salary_max: Optional[float] = Field(None, ge=0)
    salary_currency: str = Field("INR", min_length=3, max_length=3)
    salary_period: SalaryPeriod = SalaryPeriod.ANNUAL
    requirements: List[str] = Field(default_factory=list)
    must_have_skills: List[str] = Field(default_factory=list)
    nice_to_have_skills: List[str] = Field(default_factory=list)
    category: str = Field("General", min_length=1, max_length=100)
    interview_stages: List[InterviewStage] = Field(default_factory=list)
    screening_questions: List[ScreeningQuestion] = Field(default_factory=list)
    hiring_team: List[HiringTeamMember] = Field(default_factory=list)
    application_deadline: Optional[datetime] = None
    status: JobStatus = JobStatus.DRAFT
    # AI Screening Configuration
    ai_screening_enabled: bool = False
    ai_required_skills: bool = True
    ai_experience_relevance: bool = True
    ai_education_relevance: bool = True
    ai_project_relevance: bool = True
    ai_missing_qualifications: bool = True
    ai_evidence_summaries: bool = True
    # Match Score Configuration
    match_required_weight: int = 50
    match_preferred_weight: int = 30
    match_supporting_weight: int = 20

    @field_validator("salary_currency")
    @classmethod
    def normalize_currency(cls, value: str) -> str:
        return value.strip().upper()

    @field_validator("requirements", "must_have_skills", "nice_to_have_skills")
    @classmethod
    def clean_lists(cls, values: List[str]) -> List[str]:
        return clean_string_list(values)

    @model_validator(mode="after")
    def validate_ranges(self):
        if self.salary_min is not None and self.salary_max is not None and self.salary_min > self.salary_max:
            raise ValueError("salary_min cannot be greater than salary_max.")
        if (
            self.min_experience_years is not None
            and self.max_experience_years is not None
            and self.min_experience_years > self.max_experience_years
        ):
            raise ValueError("min_experience_years cannot be greater than max_experience_years.")
        return self


class JobUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=3, max_length=160)
    description: Optional[str] = Field(None, min_length=10, max_length=20000)
    company_name: Optional[str] = Field(None, max_length=160)
    location: Optional[str] = Field(None, min_length=1, max_length=200)
    job_type: Optional[JobType] = None
    work_arrangement: Optional[WorkArrangement] = None
    seniority: Optional[SeniorityLevel] = None
    min_experience_years: Optional[int] = Field(None, ge=0, le=60)
    max_experience_years: Optional[int] = Field(None, ge=0, le=60)
    salary_range: Optional[str] = Field(None, max_length=200)
    salary_min: Optional[float] = Field(None, ge=0)
    salary_max: Optional[float] = Field(None, ge=0)
    salary_currency: Optional[str] = Field(None, min_length=3, max_length=3)
    salary_period: Optional[SalaryPeriod] = None
    requirements: Optional[List[str]] = None
    must_have_skills: Optional[List[str]] = None
    nice_to_have_skills: Optional[List[str]] = None
    category: Optional[str] = Field(None, min_length=1, max_length=100)
    interview_stages: Optional[List[InterviewStage]] = None
    screening_questions: Optional[List[ScreeningQuestion]] = None
    hiring_team: Optional[List[HiringTeamMember]] = None
    application_deadline: Optional[datetime] = None
    clear_application_deadline: bool = False
    status: Optional[JobStatus] = None
    status_note: Optional[str] = Field(None, max_length=300)
    # AI Screening Configuration
    ai_screening_enabled: Optional[bool] = None
    ai_required_skills: Optional[bool] = None
    ai_experience_relevance: Optional[bool] = None
    ai_education_relevance: Optional[bool] = None
    ai_project_relevance: Optional[bool] = None
    ai_missing_qualifications: Optional[bool] = None
    ai_evidence_summaries: Optional[bool] = None
    # Match Score Configuration
    match_required_weight: Optional[int] = Field(None, ge=0, le=100)
    match_preferred_weight: Optional[int] = Field(None, ge=0, le=100)
    match_supporting_weight: Optional[int] = Field(None, ge=0, le=100)

    @field_validator("salary_currency")
    @classmethod
    def normalize_currency(cls, value: Optional[str]) -> Optional[str]:
        return value.strip().upper() if value else value

    @field_validator("requirements", "must_have_skills", "nice_to_have_skills")
    @classmethod
    def clean_lists(cls, values: Optional[List[str]]) -> Optional[List[str]]:
        return values if values is None else clean_string_list(values)

    @model_validator(mode="after")
    def validate_ranges(self):
        if self.salary_min is not None and self.salary_max is not None and self.salary_min > self.salary_max:
            raise ValueError("salary_min cannot be greater than salary_max.")
        if (
            self.min_experience_years is not None
            and self.max_experience_years is not None
            and self.min_experience_years > self.max_experience_years
        ):
            raise ValueError("min_experience_years cannot be greater than max_experience_years.")
        return self


class JobStatusChange(BaseModel):
    status: JobStatus
    note: Optional[str] = Field(None, max_length=300)


class JobResponse(BaseModel):
    """Outbound requisition. Defaults keep legacy postings readable."""

    id: str
    title: str
    description: str = ""
    company_name: str = "Company"
    location: str = ""
    job_type: JobType = JobType.FULL_TIME
    work_arrangement: WorkArrangement = WorkArrangement.ONSITE
    seniority: SeniorityLevel = SeniorityLevel.MID
    min_experience_years: Optional[int] = None
    max_experience_years: Optional[int] = None
    salary_range: Optional[str] = None
    salary_min: Optional[float] = None
    salary_max: Optional[float] = None
    salary_currency: str = "INR"
    salary_period: SalaryPeriod = SalaryPeriod.ANNUAL
    salary_display: Optional[str] = None
    compensation_disclosed: bool = False
    requirements: List[str] = Field(default_factory=list)
    must_have_skills: List[str] = Field(default_factory=list)
    nice_to_have_skills: List[str] = Field(default_factory=list)
    tags: List[str] = Field(default_factory=list)
    category: str = "General"
    interview_stages: List[InterviewStage] = Field(default_factory=list)
    screening_questions: List[ScreeningQuestion] = Field(default_factory=list)
    hiring_team: List[HiringTeamMember] = Field(default_factory=list)
    application_deadline: Optional[datetime] = None
    employer_id: str = ""
    employer_name: Optional[str] = None
    status: JobStatus = JobStatus.PUBLISHED
    status_history: List[StatusHistoryEntry] = Field(default_factory=list)
    company_verified: bool = False
    location_source: str = "Employer-provided"
    published_at: Optional[datetime] = None
    closed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    # AI Screening Configuration
    ai_screening_enabled: bool = False
    ai_required_skills: bool = True
    ai_experience_relevance: bool = True
    ai_education_relevance: bool = True
    ai_project_relevance: bool = True
    ai_missing_qualifications: bool = True
    ai_evidence_summaries: bool = True
    # Match Score Configuration
    match_required_weight: int = 50
    match_preferred_weight: int = 30
    match_supporting_weight: int = 20


class JobSearchPagination(BaseModel):
    page: int
    page_size: int
    total: int
    total_pages: int
    has_next: bool
    has_previous: bool


class JobSearchResponse(BaseModel):
    items: List[JobResponse]
    pagination: JobSearchPagination
    sort: JobSort
    query: Optional[str] = None
    filters: Dict[str, Any] = Field(default_factory=dict)


class RequisitionTemplate(BaseModel):
    id: str
    name: str
    description: str = ""
    default_title: str
    category: str = "General"
    job_type: JobType = JobType.FULL_TIME
    work_arrangement: WorkArrangement = WorkArrangement.ONSITE
    seniority: SeniorityLevel = SeniorityLevel.MID
    min_experience_years: Optional[int] = None
    max_experience_years: Optional[int] = None
    must_have_skills: List[str] = Field(default_factory=list)
    nice_to_have_skills: List[str] = Field(default_factory=list)
    requirements: List[str] = Field(default_factory=list)
    interview_stages: List[InterviewStage] = Field(default_factory=list)
    screening_questions: List[ScreeningQuestion] = Field(default_factory=list)
    is_custom: bool = False
    created_at: Optional[datetime] = None


class JobTemplateSave(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    description: Optional[str] = Field(None, max_length=500)
    source_job_id: str


class JobTemplateCreate(BaseModel):
    """Fields a recruiter can override when creating from a template."""

    title: Optional[str] = Field(None, min_length=3, max_length=160)
    location: Optional[str] = Field(None, min_length=1, max_length=200)
    company_name: Optional[str] = Field(None, max_length=160)
    description: Optional[str] = Field(None, min_length=10, max_length=20000)
    salary_range: Optional[str] = Field(None, max_length=200)
    application_deadline: Optional[datetime] = None
    status: JobStatus = JobStatus.DRAFT


class JobDuplicateRequest(BaseModel):
    title: Optional[str] = Field(None, min_length=3, max_length=160)


class JobMatchResponse(BaseModel):
    id: str
    title: str
    description: str
    company_name: str
    location: str
    job_type: str
    salary_range: Optional[str] = None
    requirements: List[str]
    category: str
    seniority: Optional[str] = None
    work_arrangement: Optional[str] = None
    employer_id: str
    status: str
    created_at: datetime
    updated_at: datetime
    score: float
    semantic_similarity: float
    matched_skills: List[str]
    matched_requirements: List[str]
    match_reasons: List[str]
    evidence: Optional[str] = None
    transferable_skills: List[str]
    uncertainty_note: Optional[str] = None
    matching_mode: str
    model_version: str
