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
    company_name: Optional[str] = None
    phone: Optional[str] = None
    skills: Optional[List[str]] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"

class UserResponse(BaseModel):
    id: str
    email: EmailStr
    full_name: str
    role: UserRole
    company_name: Optional[str] = None
    phone: Optional[str] = None
    resume_url: Optional[str] = None
    bio: Optional[str] = None
    skills: Optional[List[str]] = []
    created_at: datetime


class TalentMatchResponse(UserResponse):
    """A job seeker returned by the talent matcher with match metadata."""
    score: float
    matched_skills: List[str] = []
    matched_requirements: List[str] = []

class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    company_name: Optional[str] = None
    phone: Optional[str] = None
    resume_url: Optional[str] = None
    bio: Optional[str] = None
    skills: Optional[List[str]] = []
