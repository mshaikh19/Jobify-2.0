"""Pure rules for the application lifecycle.

Nothing in this module touches MongoDB or FastAPI. That keeps the transition
table, the candidate/recruiter privacy split, and the "next step" computation
unit-testable without a database or an HTTP client.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from app.schemas.application import STATUS_LABELS, ApplicationStatus

RETENTION_DAYS = 365
REMINDER_LEAD_HOURS = 24

_applied = ApplicationStatus.APPLIED.value
_reviewed = ApplicationStatus.REVIEWED.value
_interviewing = ApplicationStatus.INTERVIEWING.value
_accepted = ApplicationStatus.ACCEPTED.value
_rejected = ApplicationStatus.REJECTED.value
_withdrawn = ApplicationStatus.WITHDRAWN.value

# Availability is a state machine, not a free-form label. A recruiter may only
# move along these edges; re-sending the current stage is a no-op (idempotent).
# Withdrawal is intentionally absent: it is a candidate-owned action handled by
# the DELETE endpoint, never a stage a recruiter can force on someone.
ALLOWED_TRANSITIONS: Dict[str, set] = {
    _applied: {_reviewed, _rejected},
    _reviewed: {_interviewing, _rejected},
    _interviewing: {_accepted, _rejected},
    _accepted: set(),
    _rejected: set(),
    _withdrawn: set(),
}

TERMINAL_STATUSES = {_accepted, _rejected, _withdrawn}


class TransitionError(ValueError):
    """Raised when a requested stage change is not allowed."""

    def __init__(self, current: str, target: str, allowed: set):
        self.current = current
        self.target = target
        self.allowed = sorted(allowed)
        allowed_text = ", ".join(STATUS_LABELS[s] for s in self.allowed) or "none (final stage)"
        super().__init__(
            f"Cannot move an application from '{STATUS_LABELS.get(current, current)}' "
            f"to '{STATUS_LABELS.get(target, target)}'. Allowed next stages: {allowed_text}."
        )


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def as_utc(value: Any) -> Optional[datetime]:
    """Normalise Mongo datetimes, ISO strings and naive values to aware UTC."""
    if value is None:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    if isinstance(value, str):
        try:
            parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return None
        return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
    return None


def normalize_status(value: Any) -> str:
    status = str(value or _applied).lower().strip()
    if status not in STATUS_LABELS:
        return _applied
    return status


def is_terminal(status: Any) -> bool:
    return normalize_status(status) in TERMINAL_STATUSES


def validate_transition(current: Any, target: Any) -> bool:
    """Return True when the stage changes, False when it is already there.

    Raises TransitionError for illegal moves, including any move out of a final
    stage. Callers must treat the False case as success without writing history.
    """
    current = normalize_status(current)
    target = normalize_status(target)
    if current == target:
        return False
    if target not in ALLOWED_TRANSITIONS.get(current, set()):
        raise TransitionError(current, target, ALLOWED_TRANSITIONS.get(current, set()))
    return True


def status_label(value: Any) -> str:
    return STATUS_LABELS.get(normalize_status(value), "Applied")


def retention_until(withdrawn_at: Optional[datetime]) -> Optional[datetime]:
    """Withdrawn records are retained for one year, then eligible for purge."""
    withdrawn_at = as_utc(withdrawn_at)
    if not withdrawn_at:
        return None
    return withdrawn_at + timedelta(days=RETENTION_DAYS)


def build_status_event(
    status: Any,
    *,
    actor_id: Optional[str] = None,
    actor_role: Optional[str] = None,
    note: Optional[str] = None,
    internal_note: Optional[str] = None,
    at: Optional[datetime] = None,
    event_type: str = "status_change",
    withdrawal_reason: Optional[str] = None,
) -> Dict[str, Any]:
    return {
        "id": uuid.uuid4().hex,
        "status": normalize_status(status),
        "event_type": event_type,
        "at": as_utc(at) or utcnow(),
        "actor_id": actor_id,
        "actor_role": actor_role,
        "note": note,
        "internal_note": internal_note,
        "withdrawal_reason": withdrawal_reason,
    }


def public_event(event: Dict[str, Any]) -> Dict[str, Any]:
    """Drop everything the candidate is not allowed to read."""
    return {
        "id": event.get("id") or uuid.uuid4().hex,
        "status": normalize_status(event.get("status")),
        "event_type": event.get("event_type", "status_change"),
        "at": as_utc(event.get("at")) or utcnow(),
        "actor_role": event.get("actor_role"),
        "note": event.get("note"),
        "withdrawal_reason": event.get("withdrawal_reason"),
    }


def full_event(event: Dict[str, Any]) -> Dict[str, Any]:
    return {
        **public_event(event),
        "actor_id": event.get("actor_id"),
        "internal_note": event.get("internal_note"),
    }


def public_feedback(entry: Dict[str, Any]) -> Dict[str, Any]:
    """Candidate sees the shared summary only, never internal deliberation.

    The evaluator's recommendation (`decision`) and private notes stay in the
    recruiter projection; sharing them would expose the deliberation behind a
    stage that the candidate may not have reached yet.
    """
    return {
        "id": entry.get("id") or uuid.uuid4().hex,
        "stage_name": entry.get("stage_name"),
        "score": entry.get("score"),
        "summary": entry.get("summary_public"),
        "created_at": as_utc(entry.get("created_at")) or utcnow(),
    }


def full_feedback(entry: Dict[str, Any]) -> Dict[str, Any]:
    return {
        **public_feedback(entry),
        "decision": entry.get("decision"),
        "reviewer_id": entry.get("reviewer_id"),
        "reviewer_name": entry.get("reviewer_name"),
        "notes_internal": entry.get("notes_internal"),
    }


def _interviews(app: Dict[str, Any]) -> List[Dict[str, Any]]:
    return [iv for iv in (app.get("interviews") or []) if isinstance(iv, dict)]


def _latest_interview(app: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    interviews = _interviews(app)
    if not interviews:
        return None
    return max(
        interviews,
        key=lambda iv: as_utc(iv.get("created_at")) or datetime.min.replace(tzinfo=timezone.utc),
    )


def serialize_interview(interview: Dict[str, Any], now: Optional[datetime] = None) -> Dict[str, Any]:
    now = as_utc(now) or utcnow()
    scheduled_at = as_utc(interview.get("scheduled_at"))
    reminder_at = scheduled_at - timedelta(hours=REMINDER_LEAD_HOURS) if scheduled_at else None
    status = str(interview.get("status") or "proposed")
    reminder_due = bool(
        status == "scheduled"
        and reminder_at
        and scheduled_at
        and reminder_at <= now < scheduled_at
    )
    responded = str(interview.get("candidate_response") or "").lower()
    action_required = False
    if status == "proposed":
        # Once the candidate has supplied availability the ball is in the
        # recruiter's court; asking them to respond again would be a dead end.
        action_required = responded not in {"propose", "accept", "decline"}
    elif status == "scheduled" and scheduled_at and scheduled_at >= now:
        action_required = responded != "accept"

    return {
        "id": interview.get("id") or uuid.uuid4().hex,
        "stage_name": interview.get("stage_name"),
        "status": status,
        "scheduled_at": scheduled_at,
        "duration_minutes": int(interview.get("duration_minutes") or 45),
        "mode": interview.get("mode") or "video",
        "location": interview.get("location"),
        "interviewer_names": interview.get("interviewer_names") or [],
        "note": interview.get("note"),
        "candidate_slots": [
            slot for slot in (as_utc(s) for s in (interview.get("candidate_slots") or [])) if slot
        ],
        "candidate_message": interview.get("candidate_message"),
        "reminder_at": reminder_at,
        "reminder_due": reminder_due,
        "action_required": action_required,
        "cancel_reason": interview.get("cancel_reason"),
        "created_at": as_utc(interview.get("created_at")) or now,
        "updated_at": as_utc(interview.get("updated_at")) or now,
    }


def next_step(app: Dict[str, Any], now: Optional[datetime] = None) -> Dict[str, Any]:
    """The single instruction the candidate should see right now."""
    now = as_utc(now) or utcnow()
    status = normalize_status(app.get("status"))

    if status == _withdrawn:
        retained = as_utc(app.get("retention_until"))
        detail = (
            f"This application is closed. Your record is retained until "
            f"{retained.date().isoformat()} and then eligible for deletion."
            if retained
            else "This application is closed."
        )
        return {"action_required": False, "label": "Application withdrawn", "detail": detail}

    if status == _rejected:
        return {
            "action_required": False,
            "label": "Application closed",
            "detail": "The hiring team is not moving forward. This decision is final.",
        }

    if status == _accepted:
        return {
            "action_required": True,
            "label": "Review your offer",
            "detail": "Respond to the offer shared by the hiring team.",
        }

    if status == _interviewing:
        interview = _latest_interview(app)
        if not interview:
            return {
                "action_required": False,
                "label": "Interview stage",
                "detail": "The hiring team will share interview details shortly.",
            }
        view = serialize_interview(interview, now=now)
        if view["status"] == "proposed":
            if str(interview.get("candidate_response") or "").lower() == "propose":
                return {
                    "action_required": False,
                    "label": "Availability sent",
                    "detail": "The hiring team will confirm one of your proposed times.",
                }
            return {
                "action_required": True,
                "label": "Respond to interview invitation",
                "detail": "Accept the proposed time or send your availability.",
            }
        if view["status"] == "scheduled" and view["scheduled_at"]:
            when = view["scheduled_at"].strftime("%b %d, %Y at %H:%M UTC")
            if view["scheduled_at"] < now:
                return {
                    "action_required": False,
                    "label": "Interview completed",
                    "detail": "Awaiting feedback from the hiring team.",
                }
            if view["reminder_due"]:
                return {
                    "action_required": view["action_required"],
                    "label": "Interview reminder",
                    "detail": f"Your interview is on {when}.",
                    "due_at": view["scheduled_at"],
                }
            if view["action_required"]:
                return {
                    "action_required": True,
                    "label": "Confirm attendance",
                    "detail": f"Confirm the interview on {when}.",
                    "due_at": view["scheduled_at"],
                }
            return {
                "action_required": False,
                "label": "Prepare for your interview",
                "detail": f"Your interview is confirmed for {when}.",
                "due_at": view["scheduled_at"],
            }
        if view["status"] == "declined":
            return {
                "action_required": False,
                "label": "Interview declined",
                "detail": "The hiring team will follow up with next steps.",
            }
        if view["status"] == "cancelled":
            return {
                "action_required": False,
                "label": "Interview cancelled",
                "detail": "The hiring team will propose a new time.",
            }

    if status == _reviewed:
        return {
            "action_required": False,
            "label": "Under review",
            "detail": "The hiring team is reviewing your application.",
        }

    return {
        "action_required": False,
        "label": "Application received",
        "detail": "Your application was submitted successfully.",
    }


def _base_view(app: Dict[str, Any], now: datetime) -> Dict[str, Any]:
    status = normalize_status(app.get("status"))
    created_at = as_utc(app.get("created_at")) or now
    return {
        "id": str(app.get("id") or app.get("_id") or ""),
        "job_id": str(app.get("job_id") or ""),
        "job_title": app.get("job_title") or "",
        "company_name": app.get("company_name") or "Company",
        "status": status,
        "current_stage": status,
        "current_stage_name": app.get("current_stage_name") or status_label(status),
        "seeker_id": str(app.get("seeker_id") or ""),
        "seeker_name": app.get("seeker_name") or "",
        "seeker_email": app.get("seeker_email") or "",
        "resume_url": app.get("resume_url"),
        "cover_letter": app.get("cover_letter"),
        "screening_answers": app.get("screening_answers") or [],
        "ai_screening": app.get("ai_screening"),
        "applied_at": as_utc(app.get("applied_at")) or created_at,
        "created_at": created_at,
        "updated_at": as_utc(app.get("updated_at")) or created_at,
        "withdrawn_at": as_utc(app.get("withdrawn_at")),
        "withdrawal_reason": app.get("withdrawal_reason"),
        "retention_until": as_utc(app.get("retention_until")),
        "next_step": next_step(app, now=now),
        "interviews": [serialize_interview(iv, now=now) for iv in _interviews(app)],
    }


def candidate_view(app: Dict[str, Any], now: Optional[datetime] = None) -> Dict[str, Any]:
    """Serialise one application for the candidate who owns it."""
    now = as_utc(now) or utcnow()
    view = _base_view(app, now)
    view["status_history"] = [
        public_event(event) for event in (app.get("status_history") or []) if isinstance(event, dict)
    ]
    view["feedback"] = [
        public_feedback(entry)
        for entry in (app.get("evaluations") or [])
        if isinstance(entry, dict) and (entry.get("summary_public") or "").strip()
    ]
    return view


def recruiter_view(app: Dict[str, Any], now: Optional[datetime] = None) -> Dict[str, Any]:
    """Serialise one application for the employer that owns the requisition."""
    now = as_utc(now) or utcnow()
    view = _base_view(app, now)
    view["status_history"] = [
        full_event(event) for event in (app.get("status_history") or []) if isinstance(event, dict)
    ]
    view["feedback"] = [
        full_feedback(entry) for entry in (app.get("evaluations") or []) if isinstance(entry, dict)
    ]
    view["reviewers"] = app.get("reviewers") or []
    view["recruiter_notes"] = app.get("recruiter_notes")
    return view
