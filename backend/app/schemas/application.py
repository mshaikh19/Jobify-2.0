from datetime import datetime
from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field


class ApplicationStatus(str, Enum):
    APPLIED = "applied"
    REVIEWED = "reviewed"
    INTERVIEWING = "interviewing"
    ACCEPTED = "accepted"
    REJECTED = "rejected"


class ScreeningAnswer(BaseModel):
    question_id: str = Field(..., min_length=1, max_length=50)
    answer: str = Field(..., max_length=1000)


class ApplicationCreate(BaseModel):
    job_id: str
    resume_url: Optional[str] = None
    cover_letter: Optional[str] = None
    screening_answers: List[ScreeningAnswer] = Field(default_factory=list)


class ApplicationStatusUpdate(BaseModel):
    status: ApplicationStatus
    recruiter_notes: Optional[str] = None


class ApplicationResponse(BaseModel):
    id: str
    job_id: str
    job_title: str
    company_name: str
    seeker_id: str
    seeker_name: str
    seeker_email: str
    resume_url: Optional[str] = None
    cover_letter: Optional[str] = None
    screening_answers: List[ScreeningAnswer] = Field(default_factory=list)
    status: ApplicationStatus
    recruiter_notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
