from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import get_current_user, require_roles
from app.core.database import db
from app.schemas.application import (
    ApplicationCreate,
    ApplicationResponse,
    ApplicationStatus,
    ApplicationStatusUpdate,
    EvaluationCreate,
    InterviewCreate,
    InterviewRespond,
    InterviewUpdate,
    RecruiterApplicationResponse,
    ReviewerAssignment,
    ReviewersUpdate,
    ScreeningAnswer,
)
from app.schemas.user import UserRole
from app.services.application_workflow import (
    TransitionError,
    build_status_event,
    candidate_view,
    is_terminal,
    normalize_status,
    recruiter_view,
    retention_until,
    status_label,
    utcnow,
    validate_transition,
)
from app.services.ai_screening import get_screening_service
from app.services.notifications import notify
from app.services.audit_service import audit_service, log_stage_change
from app.schemas.audit import AuditActions
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/applications", tags=["Applications Pipeline"])

OPEN_JOB_STATUSES = {"published", "active"}


def _deadline_passed(value) -> bool:
    if not value:
        return False
    if isinstance(value, str):
        try:
            value = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return False
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value < datetime.now(timezone.utc)


def _validate_screening(job: dict, answers: List[ScreeningAnswer]) -> List[dict]:
    """Enforce required questions, valid choices and knockout answers."""
    questions = job.get("screening_questions") or []
    if not questions:
        return [answer.model_dump() for answer in answers]

    answer_map = {answer.question_id: answer.answer.strip() for answer in answers}
    for question in questions:
        question_id = question.get("id")
        if not question_id:
            continue
        answer = answer_map.get(question_id, "")
        required = question.get("required", True)
        if required and not answer:
            raise HTTPException(
                status_code=400,
                detail=f"Please answer the screening question: {question.get('question', '')}",
            )
        if not answer:
            continue

        question_type = question.get("type")
        options = question.get("options") or []
        if question_type == "single_choice" and options and answer not in options:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid answer for screening question: {question.get('question', '')}",
            )

        knockout = question.get("knockout_answer")
        if knockout and answer.lower() == str(knockout).strip().lower():
            raise HTTPException(
                status_code=400,
                detail=(
                    "Your answer to a screening question does not meet the minimum "
                    f"requirement: {question.get('question', '')}"
                ),
            )

    return [answer.model_dump() for answer in answers]


def _object_id(value: str, label: str) -> ObjectId:
    if not ObjectId.is_valid(value):
        raise HTTPException(status_code=400, detail=f"Invalid {label} format")
    return ObjectId(value)


async def _load_application(app_id: str) -> dict:
    app_doc = await db.applications.find_one({"_id": _object_id(app_id, "Application ID")})
    if not app_doc:
        raise HTTPException(status_code=404, detail="Application not found")
    return app_doc


async def _load_job(job_id: str) -> dict:
    job = await db.jobs.find_one({"_id": _object_id(job_id, "Job ID")})
    if not job:
        raise HTTPException(status_code=404, detail="Job posting not found")
    return job


def _is_admin(current_user: dict) -> bool:
    return current_user.get("role") == UserRole.ADMIN.value


def _assert_recruiter_owns(app_doc: dict, job: dict, current_user: dict) -> None:
    if _is_admin(current_user):
        return
    if str(job.get("employer_id")) != str(current_user["id"]):
        raise HTTPException(
            status_code=403,
            detail="Not authorized to manage candidates for this requisition",
        )


def _configured_stage_names(job: dict) -> List[str]:
    return [
        str(stage.get("name"))
        for stage in (job.get("interview_stages") or [])
        if isinstance(stage, dict) and stage.get("name")
    ]


def _assert_stage_name(job: dict, stage_name: Optional[str]) -> tuple[Optional[str], Optional[str]]:
    """A recruiter may only point at a stage the requisition actually configured.
    Returns (validated_stage_name, stage_id) where stage_id == stage_name."""
    if not stage_name:
        return None, None
    configured = _configured_stage_names(job)
    if configured and stage_name not in configured:
        raise HTTPException(
            status_code=400,
            detail=f"Unknown interview stage '{stage_name}'. Configured stages: {', '.join(configured)}.",
        )
    return stage_name, stage_name


def _default_reviewers(job: dict) -> List[dict]:
    reviewers = []
    for member in job.get("hiring_team") or []:
        if not isinstance(member, dict) or not member.get("name"):
            continue
        reviewers.append(
            {
                "user_id": member.get("user_id"),
                "name": member["name"],
                "email": member.get("email"),
                "role_label": member.get("role"),
            }
        )
    return reviewers[:10]


def _find_interview(app_doc: dict, interview_id: str) -> int:
    for index, interview in enumerate(app_doc.get("interviews") or []):
        if isinstance(interview, dict) and interview.get("id") == interview_id:
            return index
    raise HTTPException(status_code=404, detail="Interview not found")


def _candidate_notification(
    app_doc: dict,
    *,
    kind: str,
    title: str,
    body: Optional[str],
    action_required: bool = False,
    dedupe_key: Optional[str] = None,
) -> None:
    return notify(
        app_doc.get("seeker_id"),
        kind=kind,
        title=title,
        body=body,
        application_id=str(app_doc.get("_id") or app_doc.get("id") or ""),
        job_id=str(app_doc.get("job_id") or ""),
        action_required=action_required,
        dedupe_key=dedupe_key,
    )


@router.post("", response_model=ApplicationResponse, status_code=status.HTTP_201_CREATED)
async def apply_for_job(
    app_in: ApplicationCreate,
    current_user: dict = Depends(require_roles([UserRole.JOB_SEEKER, UserRole.ADMIN])),
):
    _object_id(app_in.job_id, "Job ID")
    job = await _load_job(app_in.job_id)

    job_status = str(job.get("status") or "published")
    if job_status in {"draft", "paused"}:
        raise HTTPException(status_code=400, detail="This job posting is not currently accepting applications.")
    if job_status == "closed" or _deadline_passed(job.get("application_deadline")):
        raise HTTPException(status_code=400, detail="This job posting is closed for applications.")

    screening_answers = _validate_screening(job, app_in.screening_answers)

    existing_app = await db.applications.find_one(
        {"job_id": app_in.job_id, "seeker_id": current_user["id"]}
    )
    if existing_app:
        if normalize_status(existing_app.get("status")) == ApplicationStatus.WITHDRAWN.value:
            withdrawn_at = existing_app.get("withdrawn_at")
            when = withdrawn_at.date().isoformat() if hasattr(withdrawn_at, "date") else "earlier"
            raise HTTPException(
                status_code=400,
                detail=(
                    f"You withdrew from this requisition on {when}. Withdrawal records are "
                    "retained for one year, so a new application is not accepted."
                ),
            )
        raise HTTPException(status_code=400, detail="You have already applied for this position.")

    # Use provided requisition_id or default to job_id
    requisition_id = app_in.requisition_id or app_in.job_id

    now = utcnow()
    event = build_status_event(
        ApplicationStatus.APPLIED.value,
        actor_id=current_user["id"],
        actor_role="candidate",
        note="Application submitted",
        at=now,
    )
    app_doc = {
        "job_id": app_in.job_id,
        "requisition_id": requisition_id,
        "job_title": job["title"],
        "company_name": job.get("company_name") or "Company",
        "seeker_id": current_user["id"],
        "seeker_name": current_user.get("full_name") or "",
        "seeker_email": current_user.get("email") or "",
        "resume_url": app_in.resume_url or current_user.get("resume_url"),
        "cover_letter": app_in.cover_letter,
        "screening_answers": screening_answers,
        "status": ApplicationStatus.APPLIED.value,
        "current_stage_name": status_label(ApplicationStatus.APPLIED.value),
        "status_history": [event],
        "reviewers": _default_reviewers(job),
        "evaluations": [],
        "interviews": [],
        "recruiter_notes": None,
        "withdrawn_at": None,
        "withdrawal_reason": None,
        "retention_until": None,
        "applied_at": now,
        "created_at": now,
        "updated_at": now,
    }

    result = await db.applications.insert_one(app_doc)
    app_doc["_id"] = result.inserted_id
    app_doc["id"] = str(result.inserted_id)

    # Run AI screening if enabled for this job
    try:
        screening_service = get_screening_service()
        screening_result = await screening_service.screen_candidate(job, app_doc)
        
        # Store screening result in application document
        screening_data = screening_result.model_dump()
        await db.applications.update_one(
            {"_id": result.inserted_id},
            {"$set": {"ai_screening": screening_data, "updated_at": utcnow()}}
        )
        
        # Add screening result to app_doc for response
        app_doc["ai_screening"] = screening_data
        
        logger.info(f"AI screening completed for application {app_doc['id']}: "
                   f"score={screening_result.match_score}, recommendation={screening_result.recommendation}")
    except Exception as e:
        logger.warning(f"AI screening failed for application {app_doc['id']}: {e}")
        # Don't fail the application if screening fails

    # Log audit event for application creation
    await audit_service.log_simple(
        actor_id=current_user["id"],
        actor_role="candidate",
        action=AuditActions.APPLICATION_CREATE,
        category="data_modification",
        resource_type="application",
        resource_id=str(result.inserted_id),
        organization_id=job.get("employer_id"),
        metadata={"job_id": app_in.job_id, "job_title": job["title"]},
    )

    await notify(
        job.get("employer_id"),
        kind="application_received",
        title="New application received",
        body=f"{app_doc['seeker_name']} applied for {app_doc['job_title']}.",
        application_id=app_doc["id"],
        job_id=app_in.job_id,
    )

    return candidate_view(app_doc)


@router.get("/my", response_model=List[ApplicationResponse])
async def get_my_applications(
    current_user: dict = Depends(require_roles([UserRole.JOB_SEEKER, UserRole.ADMIN])),
):
    # Withdrawn applications stay listed: the candidate keeps a readable history
    # instead of the record disappearing when they withdraw.
    cursor = db.applications.find({"seeker_id": current_user["id"]}).sort("created_at", -1)
    applications = []
    async for app in cursor:
        app["id"] = str(app["_id"])
        applications.append(candidate_view(app))
    return applications


@router.get("/job/{job_id}", response_model=List[RecruiterApplicationResponse])
async def get_job_applications(
    job_id: str,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    job = await _load_job(job_id)
    _assert_recruiter_owns({}, job, current_user)

    cursor = db.applications.find({"job_id": job_id}).sort("created_at", -1)
    applications = []
    async for app in cursor:
        app["id"] = str(app["_id"])
        applications.append(recruiter_view(app))
    return applications


@router.get("/{app_id}")
async def get_application(app_id: str, current_user: dict = Depends(get_current_user)):
    """Return the same record through the viewer's role-appropriate projection."""
    app_doc = await _load_application(app_id)
    app_doc["id"] = str(app_doc["_id"])

    if str(app_doc.get("seeker_id")) == str(current_user["id"]):
        return candidate_view(app_doc)

    if current_user.get("role") in (UserRole.EMPLOYER.value, UserRole.ADMIN.value):
        job = await _load_job(str(app_doc["job_id"]))
        _assert_recruiter_owns(app_doc, job, current_user)
        return recruiter_view(app_doc)

    raise HTTPException(status_code=403, detail="Not authorized to view this application")


@router.delete("/{app_id}", response_model=ApplicationResponse)
async def withdraw_application(
    app_id: str,
    reason: Optional[str] = Query(None, max_length=500),
    current_user: dict = Depends(require_roles([UserRole.JOB_SEEKER, UserRole.ADMIN])),
):
    """Withdraw without deleting: the record and its history are retained.

    Calling this twice is safe and returns the already-withdrawn record.
    """
    app_doc = await _load_application(app_id)
    if str(app_doc.get("seeker_id")) != str(current_user["id"]) and not _is_admin(current_user):
        raise HTTPException(status_code=403, detail="Not authorized to withdraw this application")

    current_status = normalize_status(app_doc.get("status"))
    if current_status == ApplicationStatus.WITHDRAWN.value:
        app_doc["id"] = str(app_doc["_id"])
        return candidate_view(app_doc)

    if is_terminal(current_status):
        raise HTTPException(
            status_code=400,
            detail="This application is closed and can no longer be withdrawn.",
        )

    now = utcnow()
    event = build_status_event(
        ApplicationStatus.WITHDRAWN.value,
        actor_id=current_user["id"],
        actor_role="candidate",
        note="Application withdrawn by candidate",
        at=now,
        event_type="withdrawal",
        withdrawal_reason=reason,
    )
    update = {
        "status": ApplicationStatus.WITHDRAWN.value,
        "current_stage_name": status_label(ApplicationStatus.WITHDRAWN.value),
        "withdrawn_at": now,
        "withdrawal_reason": reason,
        "retention_until": retention_until(now),
        "updated_at": now,
    }
    await db.applications.update_one(
        {"_id": app_doc["_id"]},
        {"$set": update, "$push": {"status_history": event}},
    )
    app_doc.update(update)
    app_doc["status_history"] = (app_doc.get("status_history") or []) + [event]
    app_doc["id"] = str(app_doc["_id"])

    job = await db.jobs.find_one({"_id": _object_id(str(app_doc["job_id"]), "Job ID")})
    if job:
        await notify(
            job.get("employer_id"),
            kind="candidate_withdrew",
            title="Candidate withdrew",
            body=f"{app_doc.get('seeker_name') or 'A candidate'} withdrew from {app_doc.get('job_title')}.",
            application_id=app_doc["id"],
            job_id=str(app_doc["job_id"]),
        )

    return candidate_view(app_doc)


@router.patch("/{app_id}/status", response_model=RecruiterApplicationResponse)
async def update_application_status(
    app_id: str,
    status_in: ApplicationStatusUpdate,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    app_doc = await _load_application(app_id)
    job = await _load_job(str(app_doc["job_id"]))
    _assert_recruiter_owns(app_doc, job, current_user)

    target = status_in.status.value
    current_status = normalize_status(app_doc.get("status"))

    try:
        changes = validate_transition(current_status, target)
    except TransitionError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    app_doc["id"] = str(app_doc["_id"])
    # Idempotent retry: same stage, no new event, no overwritten notes.
    if not changes:
        return recruiter_view(app_doc)

    stage_name, stage_id = _assert_stage_name(job, status_in.stage_name)
    # Use provided stage_id if given, otherwise use validated stage_name as stage_id
    if status_in.stage_id:
        stage_id = status_in.stage_id
    now = utcnow()
    public_note = status_in.note or f"Stage updated to {status_label(target)}"
    internal_note = status_in.internal_note or status_in.recruiter_notes
    event = build_status_event(
        target,
        actor_id=current_user["id"],
        actor_role="recruiter",
        note=public_note,
        internal_note=internal_note,
        at=now,
    )

    update: Dict[str, Any] = {
        "status": target,
        "current_stage_name": stage_name or status_label(target),
        "current_stage_id": stage_id,
        "updated_at": now,
    }
    if internal_note:
        update["recruiter_notes"] = internal_note
    if target == ApplicationStatus.WITHDRAWN.value:
        update["withdrawn_at"] = now
        update["retention_until"] = retention_until(now)

    await db.applications.update_one(
        {"_id": app_doc["_id"]},
        {"$set": update, "$push": {"status_history": event}},
    )
    app_doc.update(update)
    app_doc["status_history"] = (app_doc.get("status_history") or []) + [event]

    # Log audit event for stage change
    await log_stage_change(
        actor_id=current_user["id"],
        actor_role=current_user.get("role", "recruiter"),
        application_id=app_id,
        from_stage=current_status,
        to_stage=target,
        organization_id=job.get("employer_id"),
        success=True,
    )

    await _candidate_notification(
        app_doc,
        kind="stage_changed",
        title=f"Application update — {app_doc.get('job_title')}",
        body=public_note,
        action_required=target == ApplicationStatus.ACCEPTED.value,
        dedupe_key=f"stage-{app_id}-{event['id']}",
    )

    return recruiter_view(app_doc)


@router.patch("/{app_id}/reviewers", response_model=RecruiterApplicationResponse)
async def update_reviewers(
    app_id: str,
    reviewers_in: ReviewersUpdate,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    app_doc = await _load_application(app_id)
    job = await _load_job(str(app_doc["job_id"]))
    _assert_recruiter_owns(app_doc, job, current_user)

    seen = set()
    reviewers = []
    for reviewer in reviewers_in.reviewers:
        key = (reviewer.email or reviewer.name or "").strip().lower()
        if not key or key in seen:
            continue
        seen.add(key)
        reviewers.append(reviewer.model_dump())

    now = utcnow()
    await db.applications.update_one(
        {"_id": app_doc["_id"]},
        {"$set": {"reviewers": reviewers, "updated_at": now}},
    )
    app_doc["id"] = str(app_doc["_id"])
    app_doc["reviewers"] = reviewers
    app_doc["updated_at"] = now
    return recruiter_view(app_doc)


@router.post(
    "/{app_id}/evaluations",
    response_model=RecruiterApplicationResponse,
    status_code=status.HTTP_201_CREATED,
)
async def add_evaluation(
    app_id: str,
    evaluation_in: EvaluationCreate,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    app_doc = await _load_application(app_id)
    job = await _load_job(str(app_doc["job_id"]))
    _assert_recruiter_owns(app_doc, job, current_user)
    _assert_stage_name(job, evaluation_in.stage_name)

    now = utcnow()
    entry = {
        "id": ObjectId().binary.hex()[:24],
        "stage_name": evaluation_in.stage_name,
        "decision": evaluation_in.decision,
        "score": evaluation_in.score,
        "summary_public": evaluation_in.summary_public,
        "notes_internal": evaluation_in.notes_internal,
        "reviewer_id": current_user["id"],
        "reviewer_name": current_user.get("full_name"),
        "created_at": now,
    }
    await db.applications.update_one(
        {"_id": app_doc["_id"]},
        {"$push": {"evaluations": entry}, "$set": {"updated_at": now}},
    )
    app_doc["id"] = str(app_doc["_id"])
    app_doc["evaluations"] = (app_doc.get("evaluations") or []) + [entry]
    app_doc["updated_at"] = now

    # Log audit event for evaluation
    from app.services.audit_service import log_evaluation_submit
    await log_evaluation_submit(
        actor_id=current_user["id"],
        actor_role=current_user.get("role", "recruiter"),
        application_id=app_id,
        evaluation_id=entry["id"],
        decision=evaluation_in.decision,
        score=evaluation_in.score,
        organization_id=job.get("employer_id"),
    )

    if (evaluation_in.summary_public or "").strip():
        await _candidate_notification(
            app_doc,
            kind="feedback_shared",
            title=f"New feedback — {app_doc.get('job_title')}",
            body=evaluation_in.summary_public[:300],
            dedupe_key=f"feedback-{entry['id']}",
        )

    return recruiter_view(app_doc)


@router.post(
    "/{app_id}/interviews",
    response_model=RecruiterApplicationResponse,
    status_code=status.HTTP_201_CREATED,
)
async def schedule_interview(
    app_id: str,
    interview_in: InterviewCreate,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    app_doc = await _load_application(app_id)
    job = await _load_job(str(app_doc["job_id"]))
    _assert_recruiter_owns(app_doc, job, current_user)

    if normalize_status(app_doc.get("status")) != ApplicationStatus.INTERVIEWING.value:
        raise HTTPException(
            status_code=400,
            detail="Move the application to the Interviewing stage before scheduling an interview.",
        )

    stage_name, _ = _assert_stage_name(job, interview_in.stage_name)
    now = utcnow()
    scheduled_at = interview_in.scheduled_at
    if scheduled_at and scheduled_at.tzinfo is None:
        scheduled_at = scheduled_at.replace(tzinfo=timezone.utc)
    if scheduled_at and scheduled_at <= now:
        raise HTTPException(status_code=400, detail="Interview time must be in the future.")

    interview = {
        "id": ObjectId().binary.hex()[:24],
        "stage_name": stage_name,
        "status": "scheduled" if scheduled_at else "proposed",
        "scheduled_at": scheduled_at,
        "duration_minutes": interview_in.duration_minutes,
        "mode": interview_in.mode.value,
        "location": interview_in.location,
        "interviewer_names": interview_in.interviewer_names,
        "note": interview_in.note,
        "candidate_slots": [],
        "candidate_message": None,
        "candidate_response": None,
        "cancel_reason": None,
        "created_at": now,
        "updated_at": now,
    }
    await db.applications.update_one(
        {"_id": app_doc["_id"]},
        {"$push": {"interviews": interview}, "$set": {"updated_at": now}},
    )
    app_doc["id"] = str(app_doc["_id"])
    app_doc["interviews"] = (app_doc.get("interviews") or []) + [interview]
    app_doc["updated_at"] = now

    # Log audit event for interview scheduling
    from app.services.audit_service import log_interview_schedule
    await log_interview_schedule(
        actor_id=current_user["id"],
        actor_role=current_user.get("role", "recruiter"),
        application_id=app_id,
        interview_id=interview["id"],
        scheduled_at=scheduled_at or now,
        organization_id=job.get("employer_id"),
    )

    if scheduled_at:
        title = f"Interview scheduled — {app_doc.get('job_title')}"
        body = f"{scheduled_at.strftime('%b %d, %Y at %H:%M UTC')} ({interview['mode']})."
    else:
        title = f"Interview availability requested — {app_doc.get('job_title')}"
        body = "The hiring team asked you to confirm a time or share your availability."

    await _candidate_notification(
        app_doc,
        kind="interview_scheduled",
        title=title,
        body=body,
        action_required=True,
        dedupe_key=f"interview-{interview['id']}-created",
    )

    return recruiter_view(app_doc)


@router.patch("/{app_id}/interviews/{interview_id}", response_model=RecruiterApplicationResponse)
async def update_interview(
    app_id: str,
    interview_id: str,
    interview_in: InterviewUpdate,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    app_doc = await _load_application(app_id)
    job = await _load_job(str(app_doc["job_id"]))
    _assert_recruiter_owns(app_doc, job, current_user)
    index = _find_interview(app_doc, interview_id)
    interview = app_doc["interviews"][index]

    now = utcnow()
    update = interview_in.model_dump(exclude_none=True)
    if update.get("mode") is not None:
        update["mode"] = interview_in.mode.value
    if update.get("status") is not None:
        update["status"] = interview_in.status.value

    scheduled_at = update.get("scheduled_at")
    if scheduled_at:
        if scheduled_at.tzinfo is None:
            scheduled_at = scheduled_at.replace(tzinfo=timezone.utc)
        if scheduled_at <= now:
            raise HTTPException(status_code=400, detail="Interview time must be in the future.")
        update["scheduled_at"] = scheduled_at
        update.setdefault("status", "scheduled")

    if update.get("status") == "cancelled" and not (update.get("cancel_reason") or interview.get("cancel_reason")):
        raise HTTPException(status_code=400, detail="A cancellation reason is required.")

    update["updated_at"] = now
    await db.applications.update_one(
        {"_id": app_doc["_id"]},
        {"$set": {f"interviews.{index}": {**interview, **update}, "updated_at": now}},
    )
    interview.update(update)
    app_doc["id"] = str(app_doc["_id"])
    app_doc["updated_at"] = now

    if update.get("status") == "cancelled":
        title = f"Interview cancelled — {app_doc.get('job_title')}"
        body = update.get("cancel_reason")
    elif scheduled_at:
        title = f"Interview rescheduled — {app_doc.get('job_title')}"
        body = f"New time: {scheduled_at.strftime('%b %d, %Y at %H:%M UTC')}."
    else:
        title = f"Interview details updated — {app_doc.get('job_title')}"
        body = "Review the latest interview details."

    await _candidate_notification(
        app_doc,
        kind="interview_updated",
        title=title,
        body=body,
        action_required=True,
        dedupe_key=f"interview-{interview_id}-{now.isoformat()}",
    )

    return recruiter_view(app_doc)


@router.post("/{app_id}/interviews/{interview_id}/respond", response_model=ApplicationResponse)
async def respond_to_interview(
    app_id: str,
    interview_id: str,
    response_in: InterviewRespond,
    current_user: dict = Depends(require_roles([UserRole.JOB_SEEKER, UserRole.ADMIN])),
):
    app_doc = await _load_application(app_id)
    if str(app_doc.get("seeker_id")) != str(current_user["id"]) and not _is_admin(current_user):
        raise HTTPException(status_code=403, detail="Not authorized to respond for this application")

    index = _find_interview(app_doc, interview_id)
    interview = app_doc["interviews"][index]
    if interview.get("status") in {"cancelled", "completed"}:
        raise HTTPException(status_code=400, detail="This interview can no longer be changed.")

    now = utcnow()
    update: Dict[str, Any] = {
        "candidate_response": response_in.action,
        "candidate_message": response_in.message,
        "updated_at": now,
    }

    if response_in.action == "accept":
        if not interview.get("scheduled_at"):
            raise HTTPException(
                status_code=400,
                detail="There is no proposed time to accept. Send your availability instead.",
            )
        update["status"] = "scheduled"
    elif response_in.action == "decline":
        update["status"] = "declined"
    else:
        update["status"] = "proposed"
        update["candidate_slots"] = [
            slot if slot.tzinfo else slot.replace(tzinfo=timezone.utc) for slot in response_in.slots
        ]

    interview.update(update)
    app_doc["interviews"][index] = interview
    await db.applications.update_one(
        {"_id": app_doc["_id"]},
        {"$set": {"interviews": app_doc["interviews"], "updated_at": now}},
    )
    app_doc["id"] = str(app_doc["_id"])
    app_doc["updated_at"] = now

    job = await db.jobs.find_one({"_id": _object_id(str(app_doc["job_id"]), "Job ID")})
    if job:
        await notify(
            job.get("employer_id"),
            kind="interview_response",
            title="Candidate responded to an interview",
            body=f"{app_doc.get('seeker_name') or 'A candidate'} chose '{response_in.action}' for {app_doc.get('job_title')}.",
            application_id=app_doc["id"],
            job_id=str(app_doc["job_id"]),
            action_required=response_in.action != "accept",
            dedupe_key=f"interview-{interview_id}-response-{now.isoformat()}",
        )

    return candidate_view(app_doc)
