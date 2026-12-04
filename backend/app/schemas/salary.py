"""Pydantic schemas for the Salary & Compensation Intelligence API."""

from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class CompensationPercentiles(BaseModel):
    p25: int = Field(..., description="25th percentile base salary")
    p50: int = Field(..., description="Median (50th percentile) base salary")
    p75: int = Field(..., description="75th percentile base salary")
    p90: int = Field(..., description="90th percentile base salary")
    equity: str = Field(..., description="Typical equity ownership bracket")
    bonus: str = Field(..., description="Target annual bonus / sign-on")


class CompensationTrack(BaseModel):
    id: str
    title: str
    levels: Dict[str, CompensationPercentiles]


class SalaryRegion(BaseModel):
    id: str
    name: str
    factor: float


class BenchmarkRow(BaseModel):
    role: str
    discipline: str
    p25: str
    p50: str
    p75: str
    p90: str
    equity: str
    yoy: str


class CareerLadderLevel(BaseModel):
    id: str
    title: str
    description: str
    band: str
    typical_base: Optional[str] = None


class OfferEvaluationRequest(BaseModel):
    base: float = Field(..., ge=0, description="Base annual cash salary")
    bonus: float = Field(0, ge=0, description="Annual target bonus")
    equity: float = Field(0, ge=0, description="Annualized equity value")
    track: str = Field(..., description="Compensation track id")
    level: str = Field(..., description="Seniority level id")
    region: str = Field(..., description="Salary region id")


class OfferEvaluationResponse(BaseModel):
    total_comp: int
    percentile: str
    grade: str
    tip: str
