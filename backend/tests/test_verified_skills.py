import asyncio
from unittest.mock import AsyncMock, MagicMock

import pytest
from bson import ObjectId
from fastapi import HTTPException

from app.api.v1 import verification as ver_api
from app.schemas.user import UserRole
from app.schemas.verification import (
    ChallengeSubmissionCreate,
    PortfolioLinkCreate,
    ReviewerOverrideRequest,
    RubricResult,
)


def test_portfolio_url_validation_blocks_ssrf_and_unsafe_schemes():
    with pytest.raises(HTTPException) as exc1:
        ver_api._validate_safe_external_url("http://127.0.0.1:8000/secret")
    assert exc1.value.status_code == 400

    with pytest.raises(HTTPException) as exc2:
        ver_api._validate_safe_external_url("javascript:alert(1)")
    assert exc2.value.status_code == 400

    url, provider, slug = ver_api._validate_safe_external_url("https://github.com/octocat/Hello-World")
    assert provider == "github"
    assert slug == "octocat/Hello-World"
    assert url.startswith("https://")


def test_challenge_submission_requires_explicit_consent():
    with pytest.raises(HTTPException) as exc:
        asyncio.run(
            ver_api.submit_challenge(
                ChallengeSubmissionCreate(
                    challenge_id="challenge-rate-limiter",
                    language="python",
                    code="def allow():\n    return True\n",
                    consent_accepted=False,
                ),
                {"id": "cand-1", "role": UserRole.JOB_SEEKER.value},
            )
        )
    assert exc.value.status_code == 400


def test_sandbox_never_executes_code_on_api_host(monkeypatch):
    fake_db = MagicMock()
    res = MagicMock()
    res.inserted_id = ObjectId()
    fake_db.challenge_submissions.insert_one = AsyncMock(return_value=res)
    monkeypatch.setattr(ver_api, "db", fake_db)

    sub = asyncio.run(
        ver_api.submit_challenge(
            ChallengeSubmissionCreate(
                challenge_id="challenge-rate-limiter",
                language="python",
                code="def allow(user_id):\n    # malicious os.system('rm -rf /') never runs\n    return True\n",
                consent_accepted=True,
                accommodation_requested="1.5x extended time",
            ),
            {"id": "cand-1", "role": UserRole.JOB_SEEKER.value},
        )
    )
    assert sub["host_execution"] is False
    assert sub["network_isolated"] is True
    assert sub["accommodation_requested"] == "1.5x extended time"
    assert sub["total_score"] > 0


def test_reviewer_override_updates_rubric_and_records_provenance(monkeypatch):
    sub_id = str(ObjectId())
    fake_db = MagicMock()
    fake_db.challenge_submissions.find_one = AsyncMock(
        side_effect=[
            {"_id": ObjectId(sub_id), "candidate_id": "cand-1"},
            {
                "_id": ObjectId(sub_id),
                "candidate_id": "cand-1",
                "challenge_id": "challenge-rate-limiter",
                "language": "python",
                "consent_accepted": True,
                "execution_mode": "static_rubric_check_no_host_exec",
                "host_execution": False,
                "network_isolated": True,
                "rubric_results": [{"criterion": "Correctness", "score": 38, "max_points": 40, "notes": "Verified"}],
                "total_score": 38,
                "max_score": 40,
                "reviewer_override": {"reviewer_id": "emp-1", "reason": "Manual code review"},
                "evidence_provenance": "Micro-task",
                "created_at": "2026-01-01T00:00:00Z",
                "updated_at": "2026-01-01T00:00:00Z",
            },
        ]
    )
    fake_db.challenge_submissions.update_one = AsyncMock()
    monkeypatch.setattr(ver_api, "db", fake_db)

    updated = asyncio.run(
        ver_api.override_submission_rubric(
            sub_id,
            ReviewerOverrideRequest(
                rubric_results=[RubricResult(criterion="Correctness", score=38, max_points=40, notes="Verified")],
                override_reason="Manual code review",
            ),
            {"id": "emp-1", "full_name": "Recruiter", "role": UserRole.EMPLOYER.value},
        )
    )
    assert updated["total_score"] == 38
    assert updated["reviewer_override"]["reviewer_id"] == "emp-1"


def test_candidate_evidence_discloses_separation_from_semantic_score(monkeypatch):
    fake_db = MagicMock()

    class EmptyCursor:
        def sort(self, *args, **kwargs):
            return self

        def __aiter__(self):
            return self

        async def __anext__(self):
            raise StopAsyncIteration

    fake_db.portfolio_links.find = MagicMock(return_value=EmptyCursor())
    fake_db.challenge_submissions.find = MagicMock(return_value=EmptyCursor())
    monkeypatch.setattr(ver_api, "db", fake_db)

    evidence = asyncio.run(
        ver_api.get_candidate_evidence(
            "cand-1",
            {"id": "cand-1", "role": UserRole.JOB_SEEKER.value},
        )
    )
    assert "separate from the semantic match score" in evidence.signal_disclosure.lower()
