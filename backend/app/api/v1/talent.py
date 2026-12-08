"""Semantic candidate and job recommendations."""

import asyncio
import hashlib
import logging
import math
import os
import re
import time
from datetime import datetime, timezone
from typing import Callable, Dict, List, Optional, Sequence

import re
from typing import Any, List, Optional
from fastapi import APIRouter, HTTPException, status, Depends, Query
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status

from app.api.deps import get_current_user, require_roles
from app.core.database import db
from app.schemas.job import JobMatchResponse, JobType, SeniorityLevel, WorkArrangement
from app.schemas.user import (
    MatchFeedbackCreate,
    MatchFeedbackResponse,
    TalentMatchResponse,
    UserRole,
)
from app.services.talent_matching import (
    CandidateProfile,
    FastEmbedEncoder,
    JobProfile,
    MatchingMetrics,
    SemanticTalentMatchingService,
    query_vector_index,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/talent", tags=["Semantic Talent Matching"])

_metrics = MatchingMetrics()
_encoder = FastEmbedEncoder(metrics=_metrics)
_matcher = SemanticTalentMatchingService(model_version=_encoder.model_name)
_VECTOR_INDEX_NAME = os.getenv("JOBIFY_VECTOR_SEARCH_INDEX")

_CANDIDATE_PROJECTION = {
    "_id": 1,
    "role": 1,
    "full_name": 1,
    "skills": 1,
    "bio": 1,
    "headline": 1,
    "professional_summary": 1,
    "current_job_title": 1,
    "experience": 1,
    "total_experience": 1,
    "education": 1,
    "degree": 1,
    "field_of_study": 1,
    "industry": 1,
    "seniority": 1,
    "work_arrangement": 1,
    "location": 1,
    "avatar_url": 1,
    "discoverable_to_recruiters": 1,
    "semantic_embedding": 1,
    "semantic_embedding_hash": 1,
    "semantic_embedding_model": 1,
}

_JOB_PROJECTION = {
    "_id": 1,
    "title": 1,
    "description": 1,
    "category": 1,
    "requirements": 1,
    "location": 1,
    "job_type": 1,
    "seniority": 1,
    "work_arrangement": 1,
    "company_name": 1,
    "salary_range": 1,
    "employer_id": 1,
    "status": 1,
    "created_at": 1,
    "updated_at": 1,
    "semantic_embedding": 1,
    "semantic_embedding_hash": 1,
    "semantic_embedding_model": 1,
}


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


def _job_profile_from_doc(doc: dict, search_query: Optional[str] = None) -> JobProfile:
    # If search_query is provided, append it to description for better matching
    description = doc.get("description", "")
    if search_query:
        description = f"{description}\n\nRecruiter search query: {search_query}"
    
    return JobProfile(
        job_id=str(doc["_id"]),
        title=doc.get("title", ""),
        description=description,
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


def _candidate_profile_from_doc(doc: dict) -> CandidateProfile:
    skills = doc.get("skills") or []
    education_parts = " ".join(
        str(v).strip()
        for v in [doc.get("degree"), doc.get("field_of_study"), doc.get("education")]
        if v and str(v).strip()
    )
    profile_fields = [
        doc.get("headline"),
        doc.get("current_job_title"),
        doc.get("professional_summary"),
        doc.get("bio"),
        doc.get("experience"),
        doc.get("total_experience"),
        f"Education: {education_parts}" if education_parts else None,
        f"Industry: {doc.get('industry')}" if doc.get("industry") else None,
        "Skills: " + ", ".join(str(skill) for skill in skills if skill),
    ]
    profile_text = "\n".join(
        str(value).strip() for value in profile_fields if value and str(value).strip()
    )
    return CandidateProfile(
        candidate_id=str(doc.get("_id") or doc.get("id")),
        full_name=doc.get("full_name", ""),
        email="",
        skills=skills,
        bio=doc.get("bio"),
        location=doc.get("location") or "",
        role=doc.get("role", UserRole.JOB_SEEKER.value),
        profile_text=profile_text,
        seniority=doc.get("seniority"),
        work_arrangement=doc.get("work_arrangement"),
        headline=doc.get("headline"),
        experience=doc.get("experience") or doc.get("total_experience"),
    )


def _embedding_fingerprint(text: str) -> str:
    content = f"{_encoder.model_name}\0{text}".encode("utf-8")
    return hashlib.sha256(content).hexdigest()


async def _ensure_embeddings(
    collection,
    docs: Sequence[dict],
    text_builder: Callable[[dict], str],
) -> Dict[str, List[float]]:
    entries = []
    embeddings: Dict[str, List[float]] = {}
    for doc in docs:
        entity_id = str(doc["_id"])
        text = text_builder(doc)
        if not text.strip():
            continue
        fingerprint = _embedding_fingerprint(text)
        cached = doc.get("semantic_embedding")
        if (
            doc.get("semantic_embedding_hash") == fingerprint
            and doc.get("semantic_embedding_model") == _encoder.model_name
            and isinstance(cached, list)
            and cached
            and all(
                isinstance(value, (int, float)) and math.isfinite(value)
                for value in cached
            )
        ):
            embeddings[entity_id] = cached
        else:
            entries.append((entity_id, doc["_id"], text, fingerprint))

    if not entries:
        _metrics.record_cache(len(embeddings), 0)
        return embeddings

    _metrics.record_cache(len(embeddings), len(entries))

    try:
        generated = await asyncio.to_thread(
            _encoder.embed_texts, [entry[2] for entry in entries]
        )
    except Exception as exc:
        logger.exception("Failed to generate semantic embeddings")
        raise HTTPException(
            status_code=503,
            detail="Semantic matching is temporarily unavailable. Check the embedding model setup.",
        ) from exc

    if len(generated) != len(entries):
        raise HTTPException(
            status_code=503,
            detail="Semantic matching returned an invalid embedding response.",
        )

    for (entity_id, object_id, _, fingerprint), vector in zip(entries, generated):
        await collection.update_one(
            {"_id": object_id},
            {
                "$set": {
                    "semantic_embedding": vector,
                    "semantic_embedding_hash": fingerprint,
                    "semantic_embedding_model": _encoder.model_name,
                }
            },
        )
        embeddings[entity_id] = vector

    return embeddings


async def _get_job_embedding(job_doc: dict, search_query: Optional[str]) -> List[float]:
    if search_query:
        job_text = _matcher.job_text(_job_profile_from_doc(job_doc, search_query))
        try:
            return (await asyncio.to_thread(_encoder.embed_texts, [job_text]))[0]
        except Exception as exc:
            logger.exception("Failed to embed recruiter search query")
            raise HTTPException(
                status_code=503,
                detail="Semantic matching is temporarily unavailable. Check the embedding model setup.",
            ) from exc

    vectors = await _ensure_embeddings(
        db.jobs,
        [job_doc],
        lambda doc: _matcher.job_text(_job_profile_from_doc(doc)),
    )
    return vectors.get(str(job_doc["_id"]), [])


def _job_response_data(doc: dict, result) -> dict:
    return {
        "id": str(doc["_id"]),
        "title": doc.get("title", ""),
        "description": doc.get("description", ""),
        "company_name": doc.get("company_name", ""),
        "location": doc.get("location", ""),
        "job_type": doc.get("job_type", JobType.FULL_TIME.value),
        "salary_range": doc.get("salary_range"),
        "requirements": doc.get("requirements") or [],
        "category": doc.get("category", "General"),
        "seniority": doc.get("seniority"),
        "work_arrangement": doc.get("work_arrangement"),
        "employer_id": str(doc.get("employer_id", "")),
        "status": doc.get("status", "active"),
        "created_at": doc["created_at"],
        "updated_at": doc["updated_at"],
        "score": result.score,
        "semantic_similarity": result.semantic_similarity,
        "matched_skills": result.matched_skills,
        "matched_requirements": result.matched_requirements,
        "match_reasons": result.match_reasons,
        "evidence": result.evidence,
        "transferable_skills": result.transferable_skills,
        "uncertainty_note": result.uncertainty_note,
        "matching_mode": result.matching_mode,
        "model_version": result.model_version,
    }


@router.get("/recommended-jobs", response_model=List[JobMatchResponse])
async def recommended_jobs(
    response: Response,
    top_k: int = Query(20, ge=1, le=100),
    skip: int = Query(0, ge=0),
    location: Optional[str] = Query(None, max_length=120),
    category: Optional[str] = Query(None, max_length=120),
    job_type: Optional[JobType] = Query(None),
    seniority: Optional[SeniorityLevel] = Query(None),
    work_arrangement: Optional[WorkArrangement] = Query(None),
    fallback_to_lexical: bool = Query(True),
    current_user: dict = Depends(require_roles([UserRole.JOB_SEEKER])),
):
    """Rank active jobs against the authenticated candidate's own profile."""
    started = time.perf_counter()
    candidate = _candidate_profile_from_doc(current_user)
    if not candidate.profile_text.strip():
        response.headers["X-Total-Count"] = "0"
        return []

    job_query = {"status": "active"}
    if location:
        job_query["location"] = {"$regex": re.escape(location.strip()), "$options": "i"}
    if category:
        job_query["category"] = {"$regex": re.escape(category.strip()), "$options": "i"}
    if job_type:
        job_query["job_type"] = job_type.value
    if seniority:
        job_query["seniority"] = seniority.value
    if work_arrangement:
        job_query["work_arrangement"] = work_arrangement.value

    cursor = db.jobs.find(job_query, _JOB_PROJECTION).sort("created_at", -1)
    job_docs = [doc async for doc in cursor]
    if not job_docs:
        response.headers["X-Total-Count"] = "0"
        return []

    job_profiles = [_job_profile_from_doc(doc) for doc in job_docs]
    used_fallback = False

    try:
        candidate_vector_map = await _ensure_embeddings(
            db.users,
            [current_user],
            lambda doc: _matcher.candidate_text(_candidate_profile_from_doc(doc)),
        )
        candidate_vector = candidate_vector_map.get(candidate.candidate_id, [])
        if not candidate_vector:
            response.headers["X-Total-Count"] = "0"
            return []

        indexed_docs = await query_vector_index(
            db.jobs,
            candidate_vector,
            index_name=_VECTOR_INDEX_NAME,
            filter_query=job_query,
            projection=_JOB_PROJECTION,
            limit=skip + top_k,
        )
        if indexed_docs is not None:
            job_docs = indexed_docs
            job_profiles = [_job_profile_from_doc(doc) for doc in job_docs]

        job_vectors = await _ensure_embeddings(
            db.jobs,
            job_docs,
            lambda doc: _matcher.job_text(_job_profile_from_doc(doc)),
        )
        ranked = _matcher.rank_jobs_for_candidate(
            candidate,
            job_profiles,
            candidate_vector,
            job_vectors,
        )
    except Exception as exc:
        logger.exception("Semantic matching failed, falling back to lexical")
        if not fallback_to_lexical:
            _metrics.record_request((time.perf_counter() - started) * 1000, error=True)
            raise HTTPException(
                status_code=503,
                detail="Semantic matching is temporarily unavailable. Check the embedding model setup.",
            ) from exc
        used_fallback = True
        ranked = _matcher.rank_jobs_lexical_fallback(candidate, job_profiles)

    _metrics.record_request((time.perf_counter() - started) * 1000, fallback=used_fallback)
    response.headers["X-Total-Count"] = str(len(ranked))
    page = ranked[skip : skip + top_k]
    doc_by_id = {str(doc["_id"]): doc for doc in job_docs}
    return [
        _job_response_data(doc_by_id[result.job_id], result)
        for result in page
        if result.job_id in doc_by_id
    ]


@router.get("/match/{job_id}", response_model=List[TalentMatchResponse])
async def match_talent_for_job(
    job_id: str,
    response: Response,
    top_k: int = Query(20, ge=1, le=100),
    min_score: float = Query(0.0, ge=0.0, le=100.0),
    skip: int = Query(0, ge=0),
    location: Optional[str] = Query(None, max_length=120),
    seniority: Optional[SeniorityLevel] = Query(None),
    work_arrangement: Optional[WorkArrangement] = Query(None),
    q: Optional[str] = Query(None, max_length=500),
    fallback_to_lexical: bool = Query(True),
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    """Rank only candidates who explicitly opted into recruiter discovery."""
    started = time.perf_counter()
    if not ObjectId.is_valid(job_id):
        raise HTTPException(status_code=400, detail="Invalid Job ID format")

    job_doc = await db.jobs.find_one({"_id": ObjectId(job_id)}, _JOB_PROJECTION)
    if not job_doc:
        raise HTTPException(status_code=404, detail="Job posting not found")
    if (
        job_doc["employer_id"] != current_user["id"]
        and current_user["role"] != UserRole.ADMIN.value
    ):
        raise HTTPException(
            status_code=403,
            detail="Not authorized to view talent for this job",
        )

    candidate_query: dict = {
        "role": UserRole.JOB_SEEKER.value,
        "discoverable_to_recruiters": True,
    }
    if location:
        candidate_query["location"] = {
            "$regex": re.escape(location.strip()),
            "$options": "i",
        }
    if seniority:
        candidate_query["seniority"] = seniority.value
    if work_arrangement:
        candidate_query["work_arrangement"] = work_arrangement.value

    cursor = db.users.find(candidate_query, _CANDIDATE_PROJECTION)
    candidate_docs = [doc async for doc in cursor]
    candidate_profiles = [_candidate_profile_from_doc(doc) for doc in candidate_docs]
    candidates = [profile for profile in candidate_profiles if profile.profile_text.strip()]
    if not candidates:
        response.headers["X-Total-Count"] = "0"
        return []

    search_query = q.strip() if q and q.strip() else None
    job_profile = _job_profile_from_doc(job_doc, search_query)
    used_fallback = False

    try:
        job_embedding = await _get_job_embedding(job_doc, search_query)
        indexed_docs = await query_vector_index(
            db.users,
            job_embedding,
            index_name=_VECTOR_INDEX_NAME,
            filter_query=candidate_query,
            projection=_CANDIDATE_PROJECTION,
            limit=skip + top_k,
        )
        if indexed_docs is not None:
            candidate_docs = indexed_docs
            candidate_profiles = [_candidate_profile_from_doc(doc) for doc in candidate_docs]
            candidates = [p for p in candidate_profiles if p.profile_text.strip()]

        candidate_embeddings = await _ensure_embeddings(
            db.users,
            candidate_docs,
            lambda doc: _matcher.candidate_text(_candidate_profile_from_doc(doc)),
        )
        ranked = _matcher.rank_candidates(
            job_profile,
            candidates,
            job_embedding,
            candidate_embeddings,
        )
    except Exception as exc:
        logger.exception("Semantic matching failed, falling back to lexical")
        if not fallback_to_lexical:
            _metrics.record_request((time.perf_counter() - started) * 1000, error=True)
            raise HTTPException(
                status_code=503,
                detail="Semantic matching is temporarily unavailable. Check the embedding model setup.",
            ) from exc
        if not fallback_to_lexical:
            _metrics.record_request((time.perf_counter() - started) * 1000, error=True)
            if isinstance(exc, HTTPException):
                raise
            logger.exception("Talent matching failed")
            raise HTTPException(status_code=503, detail="Semantic matching is temporarily unavailable.") from exc
        logger.warning("Semantic matching unavailable (%s); using lexical fallback", exc)
        used_fallback = True
        ranked = _matcher.rank_candidates_lexical_fallback(job_profile, candidates)

    _metrics.record_request((time.perf_counter() - started) * 1000, fallback=used_fallback)
    doc_by_id = {str(doc["_id"]): doc for doc in candidate_docs}
    results = []
    for result in ranked:
        if result.score < min_score:
            continue
        doc = doc_by_id.get(result.candidate_id)
        if not doc:
            continue
        results.append(
            TalentMatchResponse(
                id=result.candidate_id,
                full_name=doc.get("full_name", ""),
                role=doc.get("role", UserRole.JOB_SEEKER.value),
                headline=doc.get("headline"),
                current_job_title=doc.get("current_job_title"),
                location=doc.get("location"),
                experience=doc.get("experience") or doc.get("total_experience"),
                seniority=doc.get("seniority"),
                work_arrangement=doc.get("work_arrangement"),
                skills=doc.get("skills") or [],
                bio=doc.get("bio"),
                avatar_url=doc.get("avatar_url"),
                score=result.score,
                semantic_similarity=result.semantic_similarity,
                breakdown=result.breakdown,
                matched_skills=result.matched_skills,
                matched_requirements=result.matched_requirements,
                match_reasons=result.match_reasons,
                evidence=result.evidence,
                transferable_skills=result.transferable_skills,
                uncertainty_note=result.uncertainty_note,
                matching_mode=result.matching_mode,
                model_version=result.model_version,
            )
        )
    response.headers["X-Total-Count"] = str(len(results))
    return results[skip : skip + top_k]


@router.post("/feedback", response_model=MatchFeedbackResponse, status_code=status.HTTP_201_CREATED)
async def submit_match_feedback(
    feedback_in: MatchFeedbackCreate,
    current_user: dict = Depends(get_current_user),
):
    """Record recruiter or candidate relevance feedback to tune matching quality."""
    now = datetime.now(timezone.utc)
    doc = {
        "user_id": current_user["id"],
        "user_role": current_user["role"],
        "target_id": feedback_in.target_id,
        "target_type": feedback_in.target_type,
        "job_id": feedback_in.job_id,
        "rating": feedback_in.rating,
        "comment": feedback_in.comment,
        "created_at": now,
    }
    res = await db.match_feedback.insert_one(doc)
    return MatchFeedbackResponse(
        id=str(res.inserted_id),
        target_id=doc["target_id"],
        target_type=doc["target_type"],
        job_id=doc["job_id"],
        rating=doc["rating"],
        comment=doc["comment"],
        created_at=now,
    )


@router.get("/health")
async def talent_matching_health(
    current_user: dict = Depends(get_current_user),
):
    """Return semantic matching latency, cache freshness, error rate, and index status."""
    snapshot = _metrics.snapshot()
    snapshot["vector_index_configured"] = bool(_VECTOR_INDEX_NAME)
    snapshot["vector_index_name"] = _VECTOR_INDEX_NAME
    return snapshot
