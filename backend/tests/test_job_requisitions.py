from datetime import datetime, timezone

import pytest
from fastapi import HTTPException

from app.api.v1.applications import _deadline_passed, _validate_screening
from app.api.v1.jobs import _change_status, _escape_regex, _serialize_job
from app.api.v1.talent import _parse_years_experience
from app.schemas.application import ScreeningAnswer
from app.schemas.job import (
    InterviewStage,
    JobCreate,
    ScreeningQuestion,
    ScreeningQuestionType,
)
from app.services.requisition_templates import get_system_templates
from app.services.talent_matching import JobProfile, CandidateProfile, TalentMatchingService


RECRUITER = {"id": "emp-1", "email": "hr@example.com"}


def make_job(**overrides):
    doc = {
        "_id": "507f1f77bcf86cd799439011",
        "title": "Backend Engineer",
        "description": "Build reliable APIs.",
        "company_name": "Acme",
        "location": "Remote",
        "job_type": "Full-Time",
        "category": "Engineering & Tech",
        "employer_id": "emp-1",
        "status": "published",
        "created_at": datetime(2026, 1, 1, tzinfo=timezone.utc),
        "updated_at": datetime(2026, 1, 1, tzinfo=timezone.utc),
    }
    doc.update(overrides)
    return doc


def test_job_create_cleans_and_validates_structured_fields():
    job = JobCreate(
        title="Backend Engineer",
        description="Build and maintain production APIs with Python.",
        location="Remote",
        salary_min=100000,
        salary_max=180000,
        must_have_skills=["Python", " python ", "", "SQL"],
        nice_to_have_skills=["AWS", "Kubernetes"],
        status="published",
    )
    assert job.must_have_skills == ["Python", "SQL"]
    assert job.nice_to_have_skills == ["AWS", "Kubernetes"]
    assert job.status.value == "published"

    with pytest.raises(ValueError):
        JobCreate(
            title="Backend Engineer",
            description="Build and maintain production APIs.",
            location="Remote",
            salary_min=200000,
            salary_max=100000,
        )


def test_screening_question_requires_options_for_single_choice():
    with pytest.raises(ValueError):
        ScreeningQuestion(
            question="Pick one option",
            type=ScreeningQuestionType.SINGLE_CHOICE,
            options=["Only one"],
        )


def test_user_regex_input_is_escaped_and_bounded():
    escaped = _escape_regex("Python .* $100")
    assert escaped == ["Python", r"\.\*", r"\$100"]
    assert all(token.startswith("Python") or "\\" in token for token in escaped)


def test_status_transitions_enforce_lifecycle():
    job = make_job(status="draft")
    changes = _change_status(job, "published", RECRUITER, "First publish")
    assert changes["status"] == "published"
    assert changes["published_at"]
    assert changes["status_history"][0]["note"] == "First publish"

    with pytest.raises(HTTPException) as exc:
        _change_status(job, "paused", RECRUITER)
    assert exc.value.status_code == 400

    # Discarding a draft directly to closed is allowed.
    assert _change_status(job, "closed", RECRUITER)["status"] == "closed"

    with pytest.raises(HTTPException):
        _change_status(make_job(status="closed"), "paused", RECRUITER)


def test_serialization_backfills_legacy_jobs_and_claims():
    job = _serialize_job(make_job(status="active", salary_min=100000, salary_max=180000))
    assert job["status"] == "published"
    # Responses use the canonical display labels declared by WorkArrangement and
    # SeniorityLevel; legacy inputs (e.g. "onsite") are normalized to these.
    assert job["work_arrangement"] == "On-site"
    assert job["seniority"] == "Mid level"
    assert job["compensation_disclosed"] is True
    assert "₹" in (job["salary_display"] or "")
    assert job["location_source"] == "Employer-provided"


def test_templates_are_returned_as_independent_copies():
    first = get_system_templates()
    first[0].name = "Mutated"
    second = get_system_templates()
    assert second[0].name != "Mutated"
    assert len(second) >= 3


def test_structured_must_have_skills_boost_match_score():
    service = TalentMatchingService()
    job = JobProfile(
        job_id="job-1",
        title="Backend Engineer",
        description="Build APIs.",
        category="Engineering",
        requirements=["Python"],
        location="Remote",
        employer_id="emp-1",
        must_have_skills=["Python", "SQL"],
    )
    candidate = CandidateProfile(
        candidate_id="cand-1",
        full_name="Alice",
        email="alice@example.com",
        skills=["Python", "SQL"],
        bio="Backend engineer",
        location="Remote",
        role="job_seeker",
    )
    result = service.rank_candidates(job, [candidate])[0]
    assert result.breakdown["must_have"] > 0
    assert "SQL" in result.matched_skills


def test_experience_and_arrangement_signals_boost_match_score():
    service = TalentMatchingService()
    job = JobProfile(
        job_id="job-2",
        title="Senior Backend Engineer",
        description="Build APIs.",
        category="Engineering",
        requirements=["Python"],
        location="Remote",
        employer_id="emp-1",
        must_have_skills=["Python"],
        seniority="Senior",
        min_experience_years=5,
        max_experience_years=10,
        work_arrangement="Remote",
    )
    strong = CandidateProfile(
        candidate_id="strong",
        full_name="Sam",
        email="sam@example.com",
        skills=["Python"],
        bio="Senior backend engineer",
        location="Remote",
        role="job_seeker",
        years_experience=7,
        current_job_title="Senior Software Engineer",
    )
    weak = CandidateProfile(
        candidate_id="weak",
        full_name="Wes",
        email="wes@example.com",
        skills=["Python"],
        bio="Backend engineer",
        location="London",
        role="job_seeker",
        years_experience=1,
        current_job_title="Junior Software Engineer",
    )
    results = {item.candidate_id: item for item in service.rank_candidates(job, [strong, weak])}
    assert results["strong"].score > results["weak"].score
    assert results["strong"].breakdown["experience"] > 0
    assert results["strong"].breakdown["seniority"] > 0
    assert results["strong"].breakdown["work_arrangement"] > 0


def test_parse_years_experience_handles_free_text():
    assert _parse_years_experience("5 years") == 5
    assert _parse_years_experience("3-6 yrs of experience") == 3
    assert _parse_years_experience("Fresher") == 0
    assert _parse_years_experience("") is None
    assert _parse_years_experience(None) is None


def test_screening_validation_enforces_required_and_knockout_answers():
    job = {
        "screening_questions": [
            {
                "id": "auth",
                "question": "Authorised to work here?",
                "type": "yes_no",
                "required": True,
                "knockout_answer": "No",
            }
        ]
    }
    with pytest.raises(HTTPException):
        _validate_screening(job, [])

    with pytest.raises(HTTPException):
        _validate_screening(job, [ScreeningAnswer(question_id="auth", answer="no")])

    answers = _validate_screening(job, [ScreeningAnswer(question_id="auth", answer="Yes")])
    assert answers[0]["answer"] == "Yes"


def test_deadline_rejects_late_applications():
    assert _deadline_passed(datetime(2020, 1, 1, tzinfo=timezone.utc)) is True
    assert _deadline_passed(datetime(2999, 1, 1, tzinfo=timezone.utc)) is False
    assert _deadline_passed(None) is False
