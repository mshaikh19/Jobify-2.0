import asyncio
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock

import pytest
from bson import ObjectId
from fastapi import HTTPException

from app.api.v1 import pipeline as pipeline_api
from app.schemas.pipeline import (
    CompetencyRating,
    Recommendation,
    ScorecardCreate,
    StageTransitionRequest,
)
from app.schemas.user import UserRole


def test_is_job_team_member_authorizes_owner_reviewer_and_admin():
    job = {
        "employer_id": "owner-1",
        "reviewers": [{"user_id": "rev-1", "role": "interviewer"}],
    }
    assert pipeline_api._is_job_team_member(job, {"id": "owner-1", "role": "employer"})
    assert pipeline_api._is_job_team_member(job, {"id": "rev-1", "role": "employer"})
    assert pipeline_api._is_job_team_member(job, {"id": "admin-1", "role": "admin"})
    assert not pipeline_api._is_job_team_member(job, {"id": "other-1", "role": "employer"})


def test_two_reviewers_submit_independent_scorecards_without_overwriting(monkeypatch):
    app_id = str(ObjectId())
    job_id = str(ObjectId())
    fake_db = MagicMock()
    fake_db.applications.find_one = AsyncMock(return_value={
        "_id": ObjectId(app_id),
        "job_id": job_id,
        "seeker_id": "cand-1",
    })
    fake_db.jobs.find_one = AsyncMock(return_value={
        "_id": ObjectId(job_id),
        "employer_id": "rev-1",
        "reviewers": [{"user_id": "rev-2", "role": "interviewer"}],
    })
    inserted_docs = []

    async def fake_insert(doc):
        inserted_docs.append(doc)
        res = MagicMock()
        res.inserted_id = ObjectId()
        return res

    fake_db.scorecards.insert_one = AsyncMock(side_effect=fake_insert)
    fake_db.pipeline_audit_events.insert_one = AsyncMock()
    monkeypatch.setattr(pipeline_api, "db", fake_db)

    payload = ScorecardCreate(
        competencies=[CompetencyRating(competency="System Design", rating=4, evidence="Clear API boundaries")],
        overall_recommendation=Recommendation.YES,
        summary="Strong backend fundamentals.",
    )

    res1 = asyncio.run(pipeline_api.submit_scorecard(app_id, payload, {"id": "rev-1", "full_name": "Alice", "role": "employer"}))
    res2 = asyncio.run(pipeline_api.submit_scorecard(app_id, payload, {"id": "rev-2", "full_name": "Bob", "role": "employer"}))

    assert len(inserted_docs) == 2
    assert res1["reviewer_id"] == "rev-1"
    assert res2["reviewer_id"] == "rev-2"


def test_stage_transition_rejects_stale_version_with_409(monkeypatch):
    app_id = str(ObjectId())
    job_id = str(ObjectId())
    fake_db = MagicMock()
    fake_db.applications.find_one = AsyncMock(return_value={
        "_id": ObjectId(app_id),
        "job_id": job_id,
        "seeker_id": "cand-1",
        "status": "applied",
        "version": 2,
    })
    fake_db.jobs.find_one = AsyncMock(return_value={
        "_id": ObjectId(job_id),
        "employer_id": "emp-1",
    })
    monkeypatch.setattr(pipeline_api, "db", fake_db)

    with pytest.raises(HTTPException) as exc:
        asyncio.run(
            pipeline_api.transition_application_stage(
                app_id,
                StageTransitionRequest(target_stage="reviewed", expected_version=1),
                {"id": "emp-1", "full_name": "Recruiter", "role": "employer"},
            )
        )
    assert exc.value.status_code == 409


def test_stage_transition_rejects_unconfigured_stage_with_400(monkeypatch):
    app_id = str(ObjectId())
    job_id = str(ObjectId())
    fake_db = MagicMock()
    fake_db.applications.find_one = AsyncMock(return_value={
        "_id": ObjectId(app_id),
        "job_id": job_id,
        "seeker_id": "cand-1",
        "status": "applied",
        "version": 0,
    })
    fake_db.jobs.find_one = AsyncMock(return_value={
        "_id": ObjectId(job_id),
        "employer_id": "emp-1",
        "pipeline_stages": [
            {"key": "applied", "name": "Applied", "order": 0, "is_terminal": False},
            {"key": "hired", "name": "Hired", "order": 1, "is_terminal": True},
        ],
    })
    monkeypatch.setattr(pipeline_api, "db", fake_db)

    with pytest.raises(HTTPException) as exc:
        asyncio.run(
            pipeline_api.transition_application_stage(
                app_id,
                StageTransitionRequest(target_stage="nonexistent_stage"),
                {"id": "emp-1", "full_name": "Recruiter", "role": "employer"},
            )
        )
    assert exc.value.status_code == 400


def test_candidate_only_sees_candidate_visible_notes(monkeypatch):
    app_id = str(ObjectId())
    fake_db = MagicMock()
    fake_db.applications.find_one = AsyncMock(return_value={
        "_id": ObjectId(app_id),
        "job_id": str(ObjectId()),
        "seeker_id": "cand-1",
    })

    captured_queries = []

    class FakeCursor:
        def sort(self, *args, **kwargs):
            return self

        def __aiter__(self):
            return self

        async def __anext__(self):
            raise StopAsyncIteration

    def fake_find(query):
        captured_queries.append(query)
        return FakeCursor()

    fake_db.application_notes.find = fake_find
    monkeypatch.setattr(pipeline_api, "db", fake_db)

    asyncio.run(
        pipeline_api.list_application_notes(
            app_id,
            {"id": "cand-1", "role": UserRole.JOB_SEEKER.value},
        )
    )
    assert captured_queries[0]["visibility"] == "candidate_visible"
