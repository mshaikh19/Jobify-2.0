from datetime import datetime
from enum import Enum
from typing import Optional, List
from pydantic import BaseModel, EmailStr, Field


class UserRole(str, Enum):
    JOB_SEEKER = "job_seeker"
    EMPLOYER = "employer"
    ADMIN = "admin"


class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6)
    full_name: str = Field(..., min_length=2)
    role: UserRole = UserRole.JOB_SEEKER
    gender: Optional[str] = None
    education: Optional[str] = None
    company_name: Optional[str] = None
    company_size: Optional[str] = None
    industry: Optional[str] = None
    phone: Optional[str] = Field(None, pattern=r'^\+?[0-9\s\-()]{7,20}')
    country_code: Optional[str] = None
    skills: Optional[List[str]] = None
    avatar_url: Optional[str] = None
    bio: Optional[str] = None
    location: Optional[str] = None
    experience: Optional[str] = None
    headline: Optional[str] = None
    professional_summary: Optional[str] = None
    employment_status: Optional[str] = None
    total_experience: Optional[str] = None
    current_job_title: Optional[str] = None
    current_company: Optional[str] = None
    date_of_birth: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    country: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    institution_name: Optional[str] = None
    degree: Optional[str] = None
    field_of_study: Optional[str] = None
    start_year: Optional[str] = None
    graduation_year: Optional[str] = None
    education_status: Optional[str] = None
    grade_cgpa_percentage: Optional[str] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TokenWithUser(BaseModel):
    """Token returned on login/register, includes the authenticated user."""
    access_token: str
    token_type: str = "bearer"
    user: "UserResponse"


class GoogleAuthRequest(BaseModel):
    """Google Identity Services ID token ("credential") posted by the browser."""
    credential: str = Field(..., min_length=20)
    # Only honoured when the Google sign-in creates a brand-new account.
    role: Optional[UserRole] = None


class GoogleAuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserResponse"
    is_new_user: bool = False


class UserResponse(BaseModel):
    id: str
    email: EmailStr
    full_name: str
    role: UserRole
    gender: Optional[str] = None
    education: Optional[str] = None
    company_name: Optional[str] = None
    company_size: Optional[str] = None
    industry: Optional[str] = None
    phone: Optional[str] = None
    country_code: Optional[str] = None
    headline: Optional[str] = None
    professional_summary: Optional[str] = None
    employment_status: Optional[str] = None
    total_experience: Optional[str] = None
    current_job_title: Optional[str] = None
    current_company: Optional[str] = None
    date_of_birth: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    country: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    resume_url: Optional[str] = None
    bio: Optional[str] = None
    skills: Optional[List[str]] = []
    avatar_url: Optional[str] = None
    location: Optional[str] = None
    experience: Optional[str] = None
    institution_name: Optional[str] = None
    degree: Optional[str] = None
    field_of_study: Optional[str] = None
    start_year: Optional[str] = None
    graduation_year: Optional[str] = None
    education_status: Optional[str] = None
    grade_cgpa_percentage: Optional[str] = None
    onboarding_complete: bool = False
    discoverable_to_recruiters: bool = False
    seniority: Optional[str] = None
    work_arrangement: Optional[str] = None
    created_at: datetime


class TalentCandidateResponse(BaseModel):
    """Public, opt-in candidate profile fields available to recruiters."""
    id: str
    full_name: str
    role: UserRole
    headline: Optional[str] = None
    current_job_title: Optional[str] = None
    location: Optional[str] = None
    experience: Optional[str] = None
    seniority: Optional[str] = None
    work_arrangement: Optional[str] = None
    skills: List[str] = Field(default_factory=list)
    bio: Optional[str] = None
    avatar_url: Optional[str] = None


class TalentMatchEvidence(BaseModel):
    source: str
    label: str
    detail: str


class TalentMatchResponse(TalentCandidateResponse):
    """An opted-in candidate returned with semantic match details."""
    score: float
    semantic_similarity: float
    breakdown: dict[str, float] = Field(default_factory=dict)
    matched_skills: List[str] = Field(default_factory=list)
    matched_requirements: List[str] = Field(default_factory=list)
    match_reasons: List[str] = Field(default_factory=list)
    evidence: List[TalentMatchEvidence] = Field(default_factory=list)
    transferable_skills: List[str] = Field(default_factory=list)
    uncertainty_note: Optional[str] = None
    matching_mode: str = "semantic"
    model_version: Optional[str] = None


class MatchFeedbackCreate(BaseModel):
    target_id: str = Field(..., min_length=1)
    target_type: str = Field(..., pattern="^(candidate|job)$")
    job_id: Optional[str] = None
    rating: str = Field(..., pattern="^(relevant|not_relevant|missing_skill)$")
    comment: Optional[str] = Field(None, max_length=500)


class MatchFeedbackResponse(BaseModel):
    id: str
    target_id: str
    target_type: str
    job_id: Optional[str] = None
    rating: str
    comment: Optional[str] = None
    created_at: datetime


class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    onboarding_complete: Optional[bool] = None
    discoverable_to_recruiters: Optional[bool] = None
    seniority: Optional[str] = None
    work_arrangement: Optional[str] = None
    gender: Optional[str] = None
    education: Optional[str] = None
    company_name: Optional[str] = None
    company_size: Optional[str] = None
    industry: Optional[str] = None
    phone: Optional[str] = None
    country_code: Optional[str] = None
    headline: Optional[str] = None
    professional_summary: Optional[str] = None
    employment_status: Optional[str] = None
    total_experience: Optional[str] = None
    current_job_title: Optional[str] = None
    current_company: Optional[str] = None
    date_of_birth: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    country: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    resume_url: Optional[str] = None
    bio: Optional[str] = None
    skills: Optional[List[str]] = None
    avatar_url: Optional[str] = None
    location: Optional[str] = None
    experience: Optional[str] = None
    institution_name: Optional[str] = None
    degree: Optional[str] = None
    field_of_study: Optional[str] = None
    start_year: Optional[str] = None
    graduation_year: Optional[str] = None
    education_status: Optional[str] = None
    grade_cgpa_percentage: Optional[str] = None
