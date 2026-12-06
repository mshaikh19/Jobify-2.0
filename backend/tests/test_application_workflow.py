"""Unit tests for the application lifecycle rules.

These tests deliberately avoid MongoDB and HTTP: the transition table, the
candidate/recruiter privacy split, retention, and the "next step" computation
are pure functions, so they can be pinned down deterministically.
"""

from datetime import datetime, timedelta, timezone

import pytest

from app.schemas.application import (
    ApplicationStatus,
    InterviewRespond,
    StatusEventPublic,
)
from app.services.application_workflow import (
    REMINDER_LEAD_HOURS,
    RETENTION_DAYS,
    TransitionError,
    build_status_event,
    candidate_view,
    normalize_status,
    recruiter_view,
    retention_until,
    serialize_interview,
    validate_transition,
)

NOW = datetime(2026, 12, 5, 12, 0, tzinfo=timezone.utc)


def _app(**overrides):
    base = {
        "id": "66aa11bb22cc33dd44ee55ff",
        "job_id": "66aa11bb22cc33dd44ee5500",
        "job_title": "Staff Engineer",
        "company_name": "Vercel",
        "seeker_id": "66aa11bb22cc33dd44ee5501",
        "seeker_name": "Annie Chen",
        "seeker_email": "annie@example.com",
        "status": ApplicationStatus.APPLIED.value,
        "current_stage_name": "Applied",
        "status_history": [
            {
                "id": "event-1",
                "status": "applied",
                "at": NOW - timedelta(days=2),
                "actor_id": "66aa11bb22cc33dd44ee5501",
                "actor_role": "candidate",
                "note": "Application submitted",
                "internal_note": None,
            }
        ],
        "reviewers": [{"name": "Marcus Vance", "email": "marcus@vercel.com"}],
        "evaluations": [
            {
                "id": "eval-1",
                "stage_name": "System Design",
                "decision": "advance",
                "score": 4,
                "summary_public": "Strong systems thinking.",
                "notes_internal": "Cheaper than the other candidate.",
                "reviewer_id": "66aa11bb22cc33dd44ee5502",
                "reviewer_name": "Marcus Vance",
                "created_at": NOW - timedelta(days=1),
            },
            {
                "id": "eval-2",
                "stage_name": "Internal screen",
                "decision": "hold",
                "score": 3,
                "summary_public": None,
                "notes_internal": "Compensation concern; do not share.",
                "created_at": NOW - timedelta(days=1),
            },
        ],
        "interviews": [],
        "recruiter_notes": "Internal: only shortlist if headcount opens.",
        "withdrawn_at": None,
        "withdrawal_reason": None,
        "retention_until": None,
        "applied_at": NOW - timedelta(days=2),
        "created_at": NOW - timedelta(days=2),
        "updated_at": NOW - timedelta(days=1),
    }
    base.update(overrides)
    return base


def _interview(**overrides):
    base = {
        "id": "iv-1",
        "stage_name": "System Design",
        "status": "scheduled",
        "scheduled_at": NOW + timedelta(hours=48),
        "duration_minutes": 60,
        "mode": "video",
        "location": "https://meet.example.com/abc",
        "interviewer_names": ["Marcus Vance"],
        "candidate_slots": [],
        "candidate_response": None,
        "created_at": NOW - timedelta(days=1),
        "updated_at": NOW - timedelta(days=1),
    }
    base.update(overrides)
    return base


def test_forward_stage_changes_are_allowed():
    assert validate_transition("applied", "reviewed") is True
    assert validate_transition("reviewed", "interviewing") is True
    assert validate_transition("interviewing", "accepted") is True
    assert validate_transition("reviewed", "rejected") is True


def test_repeating_the_current_stage_is_idempotent():
    # The route returns success without appending a duplicate history entry.
    assert validate_transition("interviewing", "interviewing") is False


def test_skipping_a_stage_is_rejected():
    with pytest.raises(TransitionError):
        validate_transition("applied", "accepted")


def test_terminal_application_cannot_be_reopened():
    with pytest.raises(TransitionError):
        validate_transition("rejected", "interviewing")
    with pytest.raises(TransitionError):
        validate_transition("accepted", "reviewed")


def test_recruiter_cannot_force_a_withdrawal():
    # Withdrawal belongs to the candidate's DELETE endpoint, not the stage menu.
    with pytest.raises(TransitionError):
        validate_transition("reviewed", "withdrawn")


def test_unknown_status_falls_back_to_applied():
    assert normalize_status("bogus") == "applied"
    assert normalize_status(None) == "applied"


def test_withdrawal_is_retained_for_one_year():
    withdrawn_at = datetime(2026, 12, 5, 9, 30, tzinfo=timezone.utc)
    assert retention_until(withdrawn_at) == withdrawn_at + timedelta(days=RETENTION_DAYS)


def test_candidate_view_hides_internal_deliberation():
    view = candidate_view(_app(), now=NOW)
    assert view["status"] == "applied"
    assert view["current_stage"] == "applied"
    assert "recruiter_notes" not in view
    assert "reviewers" not in view
    assert "internal_note" not in view["status_history"][0]
    # Only feedback with a shared summary is exposed, and the evaluator's
    # recommendation stays internal.
    assert [entry["id"] for entry in view["feedback"]] == ["eval-1"]
    assert "notes_internal" not in view["feedback"][0]
    assert "decision" not in view["feedback"][0]


def test_recruiter_view_keeps_internal_fields_for_the_same_record():
    view = recruiter_view(_app(), now=NOW)
    assert view["recruiter_notes"].startswith("Internal:")
    assert view["reviewers"][0]["name"] == "Marcus Vance"
    assert view["status_history"][0]["internal_note"] is None
    assert {e["id"] for e in view["feedback"]} == {"eval-1", "eval-2"}
    assert view["feedback"][1]["notes_internal"].startswith("Compensation")


def test_candidate_and_recruiter_agree_on_the_current_stage():
    app = _app(status="interviewing", current_stage_name="System Design")
    candidate = candidate_view(app, now=NOW)
    recruiter = recruiter_view(app, now=NOW)
    assert candidate["current_stage"] == recruiter["current_stage"] == "interviewing"
    assert candidate["current_stage_name"] == recruiter["current_stage_name"]


def test_candidate_history_never_exposes_internal_notes():
    app = _app(
        status="reviewed",
        status_history=[
            build_status_event(
                "reviewed",
                actor_id="recruiter-1",
                actor_role="recruiter",
                note="Moving you to review.",
                internal_note="Cheap hire, push quickly.",
                at=NOW,
            )
        ],
    )
    event = candidate_view(app, now=NOW)["status_history"][0]
    StatusEventPublic(**event)  # validates against the public contract
    assert event["note"] == "Moving you to review."
    assert "internal_note" not in event
    assert event["actor_role"] == "recruiter"


def test_scheduled_interview_asks_for_confirmation_then_reminds():
    app = _app(status="interviewing", interviews=[_interview()])

    before = candidate_view(app, now=NOW)["next_step"]
    assert before["action_required"] is True
    assert "Confirm attendance" == before["label"]

    reminder_window = NOW + timedelta(hours=REMINDER_LEAD_HOURS + 1)
    due = candidate_view(app, now=reminder_window)
    assert due["next_step"]["label"] == "Interview reminder"
    assert due["interviews"][0]["reminder_due"] is True

    app["interviews"] = [_interview(candidate_response="accept")]
    accepted = candidate_view(app, now=NOW)["next_step"]
    assert accepted["action_required"] is False
    assert accepted["label"] == "Prepare for your interview"


def test_availability_request_is_actionable_until_the_candidate_responds():
    app = _app(
        status="interviewing",
        interviews=[
            _interview(status="proposed", scheduled_at=None, candidate_response=None)
        ],
    )
    pending = candidate_view(app, now=NOW)
    assert pending["next_step"]["action_required"] is True
    assert pending["interviews"][0]["action_required"] is True

    app["interviews"][0]["candidate_response"] = "propose"
    app["interviews"][0]["candidate_slots"] = [NOW + timedelta(days=3)]
    shared = candidate_view(app, now=NOW)
    assert shared["next_step"]["action_required"] is False
    assert shared["next_step"]["label"] == "Availability sent"
    assert shared["interviews"][0]["action_required"] is False


def test_withdrawn_application_shows_retention_date_not_deletion():
    withdrawn_at = NOW - timedelta(days=10)
    app = _app(
        status="withdrawn",
        withdrawn_at=withdrawn_at,
        withdrawal_reason="Accepted another offer",
        retention_until=retention_until(withdrawn_at),
    )
    view = candidate_view(app, now=NOW)
    assert view["status"] == "withdrawn"
    assert view["withdrawal_reason"] == "Accepted another offer"
    assert "retained until" in view["next_step"]["detail"]
    assert view["next_step"]["action_required"] is False


def test_propose_response_requires_at_least_one_slot():
    with pytest.raises(ValueError):
        InterviewRespond(action="propose", slots=[])
    assert InterviewRespond(action="accept").slots == []
