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
    company_size: Optional[str] = None
    industry: Optional[str] = None
    phone: Optional[str] = None
    skills: Optional[List[str]] = None
    avatar_url: Optional[str] = None
    bio: Optional[str] = None
    location: Optional[str] = None
    experience: Optional[str] = None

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
    user: UserResponse

class UserResponse(BaseModel):
    id: str
    email: EmailStr
    full_name: str
    role: UserRole
    company_name: Optional[str] = None
    company_size: Optional[str] = None
    industry: Optional[str] = None
    phone: Optional[str] = None
    resume_url: Optional[str] = None
    bio: Optional[str] = None
    skills: Optional[List[str]] = []
    avatar_url: Optional[str] = None
    location: Optional[str] = None
    experience: Optional[str] = None
    created_at: datetime


class TalentMatchResponse(UserResponse):
    """A job seeker returned by the talent matcher with match metadata."""
    score: float
    matched_skills: List[str] = []
    matched_requirements: List[str] = []

class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    company_name: Optional[str] = None
    company_size: Optional[str] = None
    industry: Optional[str] = None
    phone: Optional[str] = None
    resume_url: Optional[str] = None
    bio: Optional[str] = None
    skills: Optional[List[str]] = []
    avatar_url: Optional[str] = None
    location: Optional[str] = None
    experience: Optional[str] = None
