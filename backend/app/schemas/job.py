from datetime import datetime
from enum import Enum
from typing import Optional, List
from pydantic import BaseModel, Field

class JobType(str, Enum):
    FULL_TIME = "Full-Time"
    PART_TIME = "Part-Time"
    CONTRACT = "Contract"
    INTERNSHIP = "Internship"
    REMOTE = "Remote"

class JobStatus(str, Enum):
    ACTIVE = "active"
    CLOSED = "closed"

class WorkArrangement(str, Enum):
    REMOTE = "remote"
    HYBRID = "hybrid"
    ONSITE = "onsite"


class SeniorityLevel(str, Enum):
    JUNIOR = "junior"
    MID = "mid"
    SENIOR = "senior"
    LEAD = "lead"
    EXECUTIVE = "executive"


class JobCreate(BaseModel):
    title: str = Field(..., min_length=3)
    description: str = Field(..., min_length=10)
    company_name: str
    location: str
    job_type: JobType = JobType.FULL_TIME
    salary_range: Optional[str] = None
    requirements: Optional[List[str]] = []
    category: Optional[str] = "General"
    seniority: Optional[SeniorityLevel] = None
    work_arrangement: Optional[WorkArrangement] = None


class JobUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    company_name: Optional[str] = None
    location: Optional[str] = None
    job_type: Optional[JobType] = None
    salary_range: Optional[str] = None
    requirements: Optional[List[str]] = None
    category: Optional[str] = None
    status: Optional[JobStatus] = None
    seniority: Optional[SeniorityLevel] = None
    work_arrangement: Optional[WorkArrangement] = None


class JobResponse(BaseModel):
    id: str
    title: str
    description: str
    company_name: str
    location: str
    job_type: JobType
    salary_range: Optional[str] = None
    requirements: List[str] = []
    category: Optional[str] = "General"
    seniority: Optional[SeniorityLevel] = None
    work_arrangement: Optional[WorkArrangement] = None
    employer_id: str
    status: JobStatus
    created_at: datetime
    updated_at: datetime


class MatchEvidence(BaseModel):
    source: str
    label: str
    detail: str


class JobMatchResponse(JobResponse):
    """An active job returned with candidate-specific matching signals."""
    score: float
    semantic_similarity: float
    matched_skills: List[str] = Field(default_factory=list)
    matched_requirements: List[str] = Field(default_factory=list)
    match_reasons: List[str] = Field(default_factory=list)
    evidence: List[MatchEvidence] = Field(default_factory=list)
    transferable_skills: List[str] = Field(default_factory=list)
    uncertainty_note: Optional[str] = None
    matching_mode: str = "semantic"
    model_version: Optional[str] = None
