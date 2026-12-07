"""Verified skills, portfolio links, and isolated micro-task challenges."""

from datetime import datetime, timezone
from typing import List
from urllib.parse import urlparse
import ipaddress

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user, require_roles
from app.core.database import db
from app.schemas.user import UserRole
from app.schemas.verification import (
    CandidateEvidenceResponse,
    ChallengeSubmissionCreate,
    ChallengeSubmissionResponse,
    ChallengeTemplateResponse,
    PortfolioLinkCreate,
    PortfolioLinkResponse,
    ReviewerOverrideRequest,
)
from app.services.sandbox_runner import evaluate_in_sandbox

router = APIRouter(prefix="/verification", tags=["Verified Skills & Portfolio"])

SIGNAL_DISCLOSURE = (
    "Verified skill evidence is kept separate from the semantic match score "
    "and does not automatically alter semantic ranking."
)

CHALLENGE_TEMPLATES: List[dict] = [
    {
        "id": "challenge-rate-limiter",
        "title": "Token Bucket Rate Limiter",
        "description": "Implement a thread-safe in-memory rate limiter supporting per-user burst and refill rates.",
        "supported_languages": ["python", "javascript", "typescript"],
        "time_limit_minutes": 45,
        "accessibility_accommodations": [
            "1.5x extended time available on request",
            "Screen-reader-compatible plain-text prompt",
        ],
        "rubric": [
            {"criterion": "Correctness & Edge Cases", "max_points": 40, "description": "Handles burst, refill, and boundary conditions."},
            {"criterion": "Code Clarity", "max_points": 30, "description": "Readable structure and naming."},
            {"criterion": "Complexity", "max_points": 30, "description": "O(1) time per check."},
        ],
        "disclosure_text": (
            "Submissions are evaluated in an isolated environment with no host or network access. "
            "Results are decision-support evidence only and can be removed by you at any time."
        ),
    },
    {
        "id": "challenge-sql-analytics",
        "title": "Funnel Conversion SQL Query",
        "description": "Write an aggregation query computing stage-to-stage conversion rates from application events.",
        "supported_languages": ["sql", "python"],
        "time_limit_minutes": 30,
        "accessibility_accommodations": [
            "1.5x extended time available on request",
            "High-contrast editor & keyboard-only navigation",
        ],
        "rubric": [
            {"criterion": "Query Accuracy", "max_points": 50, "description": "Accurate stage grouping and null handling."},
            {"criterion": "Readability", "max_points": 25, "description": "Clear CTEs and aliases."},
            {"criterion": "Performance", "max_points": 25, "description": "Avoids unnecessary full scans."},
        ],
        "disclosure_text": (
            "Submissions are evaluated in an isolated environment with no host or network access. "
            "Results are decision-support evidence only and can be removed by you at any time."
        ),
    },
]


def _validate_safe_external_url(raw_url: str) -> tuple[str, str, str | None]:
    parsed = urlparse(raw_url.strip())
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise HTTPException(status_code=400, detail="Only valid http/https URLs are allowed.")
    host = parsed.hostname.lower()
    if host in ("localhost", "127.0.0.1", "::1") or host.endswith(".local"):
        raise HTTPException(status_code=400, detail="Local or internal network URLs are not allowed.")
    try:
        ip = ipaddress.ip_address(host)
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
            raise HTTPException(status_code=400, detail="Private IP addresses are not allowed.")
    except ValueError:
        pass

    provider = "github" if "github.com" in host else "portfolio"
    repo_slug = None
    if provider == "github":
        parts = [p for p in parsed.path.split("/") if p]
        if len(parts) >= 2:
            repo_slug = f"{parts[0]}/{parts[1]}"
    return parsed.geturl(), provider, repo_slug


@router.post("/portfolio", response_model=PortfolioLinkResponse, status_code=status.HTTP_201_CREATED)
async def add_portfolio_link(
    link_in: PortfolioLinkCreate,
    current_user: dict = Depends(require_roles([UserRole.JOB_SEEKER, UserRole.ADMIN])),
):
    safe_url, provider, repo_slug = _validate_safe_external_url(link_in.url)
    now = datetime.now(timezone.utc)
    doc = {
        "candidate_id": current_user["id"],
        "url": safe_url,
        "title": link_in.title.strip(),
        "description": link_in.description,
        "selected_projects": link_in.selected_projects,
        "external_access_authorized": link_in.external_access_authorized,
        "provider": provider,
        "repository_slug": repo_slug,
        "provenance_note": (
            "Candidate-submitted link"
            + (" with explicit external metadata authorization." if link_in.external_access_authorized else " (self-reported; external access not authorized).")
            + " A link alone does not prove skill."
        ),
        "status": "validated_url",
        "created_at": now,
    }
    res = await db.portfolio_links.insert_one(doc)
    doc["id"] = str(res.inserted_id)
    return doc


@router.delete("/portfolio/{link_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_portfolio_link(
    link_id: str,
    current_user: dict = Depends(require_roles([UserRole.JOB_SEEKER, UserRole.ADMIN])),
):
    if not ObjectId.is_valid(link_id):
        raise HTTPException(status_code=400, detail="Invalid Link ID format")
    doc = await db.portfolio_links.find_one({"_id": ObjectId(link_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Portfolio link not found")
    if doc["candidate_id"] != current_user["id"] and current_user["role"] != UserRole.ADMIN.value:
        raise HTTPException(status_code=403, detail="Not authorized to remove this link")
    await db.portfolio_links.delete_one({"_id": ObjectId(link_id)})
    return None


@router.get("/challenges", response_model=List[ChallengeTemplateResponse])
async def list_challenge_templates(current_user: dict = Depends(get_current_user)):
    return CHALLENGE_TEMPLATES


@router.post("/challenges/submit", response_model=ChallengeSubmissionResponse, status_code=status.HTTP_201_CREATED)
async def submit_challenge(
    sub_in: ChallengeSubmissionCreate,
    current_user: dict = Depends(require_roles([UserRole.JOB_SEEKER, UserRole.ADMIN])),
):
    if not sub_in.consent_accepted:
        raise HTTPException(
            status_code=400,
            detail="Explicit candidate disclosure consent is required before submitting a challenge.",
        )
    challenge = next((c for c in CHALLENGE_TEMPLATES if c["id"] == sub_in.challenge_id), None)
    if not challenge:
        raise HTTPException(status_code=404, detail="Challenge template not found")
    if sub_in.language.lower() not in [lang.lower() for lang in challenge["supported_languages"]]:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported language '{sub_in.language}'. Supported: {challenge['supported_languages']}",
        )

    eval_result = evaluate_in_sandbox(challenge, sub_in.language, sub_in.code)
    now = datetime.now(timezone.utc)
    doc = {
        "candidate_id": current_user["id"],
        "challenge_id": sub_in.challenge_id,
        "language": sub_in.language.lower(),
        "code": sub_in.code,
        "consent_accepted": True,
        "accommodation_requested": sub_in.accommodation_requested,
        "execution_mode": eval_result["execution_mode"],
        "host_execution": eval_result["host_execution"],
        "network_isolated": eval_result["network_isolated"],
        "rubric_results": eval_result["rubric_results"],
        "total_score": eval_result["total_score"],
        "max_score": eval_result["max_score"],
        "reviewer_override": None,
        "evidence_provenance": f"Micro-task '{challenge['title']}' ({eval_result['execution_mode']})",
        "created_at": now,
        "updated_at": now,
    }
    res = await db.challenge_submissions.insert_one(doc)
    doc["id"] = str(res.inserted_id)
    return doc


@router.post("/submissions/{submission_id}/override", response_model=ChallengeSubmissionResponse)
async def override_submission_rubric(
    submission_id: str,
    override_in: ReviewerOverrideRequest,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    if not ObjectId.is_valid(submission_id):
        raise HTTPException(status_code=400, detail="Invalid Submission ID format")
    doc = await db.challenge_submissions.find_one({"_id": ObjectId(submission_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Submission not found")

    now = datetime.now(timezone.utc)
    new_total = sum(r.score for r in override_in.rubric_results)
    new_max = sum(r.max_points for r in override_in.rubric_results)
    override_meta = {
        "reviewer_id": current_user["id"],
        "reviewer_name": current_user.get("full_name", "Reviewer"),
        "reason": override_in.override_reason,
        "overridden_at": now,
    }
    await db.challenge_submissions.update_one(
        {"_id": ObjectId(submission_id)},
        {
            "$set": {
                "rubric_results": [r.model_dump() for r in override_in.rubric_results],
                "total_score": new_total,
                "max_score": new_max,
                "reviewer_override": override_meta,
                "updated_at": now,
            }
        },
    )
    updated = await db.challenge_submissions.find_one({"_id": ObjectId(submission_id)})
    updated["id"] = str(updated["_id"])
    return updated


@router.delete("/submissions/{submission_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_submission(
    submission_id: str,
    current_user: dict = Depends(require_roles([UserRole.JOB_SEEKER, UserRole.ADMIN])),
):
    if not ObjectId.is_valid(submission_id):
        raise HTTPException(status_code=400, detail="Invalid Submission ID format")
    doc = await db.challenge_submissions.find_one({"_id": ObjectId(submission_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Submission not found")
    if doc["candidate_id"] != current_user["id"] and current_user["role"] != UserRole.ADMIN.value:
        raise HTTPException(status_code=403, detail="Not authorized to delete this submission")
    await db.challenge_submissions.delete_one({"_id": ObjectId(submission_id)})
    return None


@router.get("/candidates/{candidate_id}/evidence", response_model=CandidateEvidenceResponse)
async def get_candidate_evidence(
    candidate_id: str,
    current_user: dict = Depends(get_current_user),
):
    is_self = current_user["id"] == candidate_id
    is_recruiter_or_admin = current_user.get("role") in (UserRole.EMPLOYER.value, UserRole.ADMIN.value)
    if not (is_self or is_recruiter_or_admin):
        raise HTTPException(status_code=403, detail="Not authorized to view candidate evidence")

    links_cursor = db.portfolio_links.find({"candidate_id": candidate_id}).sort("created_at", -1)
    links = []
    async for doc in links_cursor:
        doc["id"] = str(doc["_id"])
        links.append(doc)

    subs_cursor = db.challenge_submissions.find({"candidate_id": candidate_id}).sort("created_at", -1)
    subs = []
    async for doc in subs_cursor:
        doc["id"] = str(doc["_id"])
        subs.append(doc)

    return CandidateEvidenceResponse(
        candidate_id=candidate_id,
        portfolio_links=links,
        submissions=subs,
        signal_disclosure=SIGNAL_DISCLOSURE,
    )
