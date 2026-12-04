"""Talent Pool matching routes for employers.

Given an employer's job posting, ranks job seekers from the talent pool
using the deterministic TalentMatchingService so the most relevant
candidates surface first.
"""

import re
from typing import Any, List, Optional
from fastapi import APIRouter, HTTPException, status, Depends, Query
from bson import ObjectId
from app.core.database import db
from app.schemas.user import UserRole, UserResponse, TalentMatchResponse
from app.api.deps import get_current_user, require_roles
from app.services.talent_matching import (
    TalentMatchingService,
    MatchConfig,
    JobProfile,
    CandidateProfile,
)

router = APIRouter(prefix="/talent", tags=["Talent Pool"])


def _parse_years_experience(value: Any) -> Optional[int]:
    """Best-effort parse of free-text experience fields ("5 years", "3-6 yrs")."""
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return max(0, int(value))
    text = str(value).strip().lower()
    if not text or any(token in text for token in ("fresher", "entry", "graduate", "student")):
        return 0 if text else None
    match = re.search(r"(\d{1,2})", text)
    return int(match.group(1)) if match else None


def _job_profile_from_doc(doc: dict) -> JobProfile:
    return JobProfile(
        job_id=str(doc["_id"]),
        title=doc.get("title", ""),
        description=doc.get("description", ""),
        category=doc.get("category", "General"),
        requirements=doc.get("requirements") or [],
        location=doc.get("location", ""),
        employer_id=str(doc.get("employer_id", "")),
        must_have_skills=doc.get("must_have_skills") or [],
        nice_to_have_skills=doc.get("nice_to_have_skills") or [],
        seniority=doc.get("seniority", ""),
        min_experience_years=doc.get("min_experience_years"),
        max_experience_years=doc.get("max_experience_years"),
        work_arrangement=doc.get("work_arrangement", ""),
    )


def _candidate_profiles_from_docs(docs: List[dict]) -> List[CandidateProfile]:
    candidates: List[CandidateProfile] = []
    for doc in docs:
        candidates.append(
            CandidateProfile(
                candidate_id=str(doc["_id"]),
                full_name=doc.get("full_name", ""),
                email=doc.get("email", ""),
                skills=doc.get("skills") or [],
                bio=doc.get("bio"),
                location=doc.get("location") or "",
                role=doc.get("role", UserRole.JOB_SEEKER.value),
                years_experience=_parse_years_experience(
                    doc.get("total_experience") or doc.get("experience")
                ),
                headline=doc.get("headline") or "",
                current_job_title=doc.get("current_job_title") or "",
            )
        )
    return candidates


@router.get("/match/{job_id}", response_model=List[TalentMatchResponse])
async def match_talent_for_job(
    job_id: str,
    top_k: int = Query(20, ge=1, le=100, description="Number of candidates to return"),
    min_score: float = Query(0.0, ge=0.0, le=100.0, description="Minimum match score"),
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    """Return ranked job seekers for a given job posting.

    Only the job's employer (or an admin) can view the ranked talent pool
    for their own job postings.
    """
    if not ObjectId.is_valid(job_id):
        raise HTTPException(status_code=400, detail="Invalid Job ID format")

    job_doc = await db.jobs.find_one({"_id": ObjectId(job_id)})
    if not job_doc:
        raise HTTPException(status_code=404, detail="Job posting not found")

    if job_doc["employer_id"] != current_user["id"] and current_user["role"] != UserRole.ADMIN.value:
        raise HTTPException(status_code=403, detail="Not authorized to view talent for this job")

    # Fetch all active job seekers as the talent pool.
    cursor = db.users.find({"role": UserRole.JOB_SEEKER.value})
    seeker_docs: List[dict] = []
    async for doc in cursor:
        seeker_docs.append(doc)

    service = TalentMatchingService(config=MatchConfig())
    job_profile = _job_profile_from_doc(job_doc)
    candidate_profiles = _candidate_profiles_from_docs(seeker_docs)

    ranked = service.rank_candidates(job_profile, candidate_profiles, top_k=top_k)

    seeker_by_id = {str(doc["_id"]): doc for doc in seeker_docs}

    matched: List[TalentMatchResponse] = []
    for result in ranked:
        if result.score < min_score:
            continue
        doc = seeker_by_id.get(result.candidate_id)
        if not doc:
            continue
        matched.append(
            TalentMatchResponse(
                id=str(doc["_id"]),
                email=doc.get("email", ""),
                full_name=doc.get("full_name", ""),
                role=doc.get("role", UserRole.JOB_SEEKER.value),
                company_name=doc.get("company_name"),
                phone=doc.get("phone"),
                resume_url=doc.get("resume_url"),
                bio=doc.get("bio"),
                skills=doc.get("skills") or [],
                created_at=doc.get("created_at"),
                score=result.score,
                matched_skills=result.matched_skills,
                matched_requirements=result.matched_requirements,
            )
        )

    return matched
