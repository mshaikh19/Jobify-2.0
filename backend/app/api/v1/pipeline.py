"""Hiring team collaboration, configurable pipeline stages, scorecards, notes, tasks, and audit trail."""

from datetime import datetime, timezone
from typing import List
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user, require_roles
from app.core.database import db
from app.schemas.pipeline import (
    ApplicationNoteCreate,
    ApplicationNoteResponse,
    AuditEventResponse,
    NoteVisibility,
    PipelineConfigUpdate,
    PipelineStageConfig,
    PipelineTaskCreate,
    PipelineTaskResponse,
    PipelineTaskUpdate,
    ReviewerAssignmentCreate,
    ReviewerAssignmentResponse,
    ScorecardCreate,
    ScorecardResponse,
    StageTransitionRequest,
)
from app.schemas.user import UserRole

router = APIRouter(prefix="/pipeline", tags=["Hiring Pipeline & Collaboration"])

DEFAULT_PIPELINE_STAGES: List[dict] = [
    {"key": "applied", "name": "Applied", "order": 0, "is_terminal": False, "sla_hours": 48},
    {"key": "reviewed", "name": "Under Review", "order": 1, "is_terminal": False, "sla_hours": 72},
    {"key": "interviewing", "name": "Interview Loops", "order": 2, "is_terminal": False, "sla_hours": 120},
    {"key": "accepted", "name": "Offer Extended", "order": 3, "is_terminal": True, "sla_hours": None},
    {"key": "rejected", "name": "Archived", "order": 4, "is_terminal": True, "sla_hours": None},
]


def _is_job_team_member(job_doc: dict, current_user: dict) -> bool:
    if current_user.get("role") == UserRole.ADMIN.value:
        return True
    if job_doc.get("employer_id") == current_user.get("id"):
        return True
    reviewers = job_doc.get("reviewers") or []
    return any(r.get("user_id") == current_user.get("id") for r in reviewers)


async def _get_authorized_app_and_job(app_id: str, current_user: dict) -> tuple[dict, dict]:
    if not ObjectId.is_valid(app_id):
        raise HTTPException(status_code=400, detail="Invalid Application ID format")
    app_doc = await db.applications.find_one({"_id": ObjectId(app_id)})
    if not app_doc:
        raise HTTPException(status_code=404, detail="Application not found")
    job_doc = await db.jobs.find_one({"_id": ObjectId(app_doc["job_id"])})
    if not job_doc or not _is_job_team_member(job_doc, current_user):
        raise HTTPException(status_code=403, detail="Not authorized to access this application")
    return app_doc, job_doc


async def _record_audit_event(
    application_id: str,
    event_type: str,
    actor: dict,
    *,
    from_stage: str | None = None,
    to_stage: str | None = None,
    details: str | None = None,
) -> None:
    await db.pipeline_audit_events.insert_one({
        "application_id": application_id,
        "event_type": event_type,
        "actor_id": actor["id"],
        "actor_name": actor.get("full_name", "Team Member"),
        "from_stage": from_stage,
        "to_stage": to_stage,
        "details": details,
        "created_at": datetime.now(timezone.utc),
    })


@router.get("/jobs/{job_id}/stages", response_model=List[PipelineStageConfig])
async def get_job_pipeline_stages(
    job_id: str,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    if not ObjectId.is_valid(job_id):
        raise HTTPException(status_code=400, detail="Invalid Job ID format")
    job_doc = await db.jobs.find_one({"_id": ObjectId(job_id)})
    if not job_doc:
        raise HTTPException(status_code=404, detail="Job posting not found")
    if not _is_job_team_member(job_doc, current_user):
        raise HTTPException(status_code=403, detail="Not authorized to view pipeline stages")
    stages = job_doc.get("pipeline_stages") or DEFAULT_PIPELINE_STAGES
    return sorted(stages, key=lambda s: s.get("order", 0))


@router.put("/jobs/{job_id}/stages", response_model=List[PipelineStageConfig])
async def update_job_pipeline_stages(
    job_id: str,
    config_in: PipelineConfigUpdate,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    if not ObjectId.is_valid(job_id):
        raise HTTPException(status_code=400, detail="Invalid Job ID format")
    job_doc = await db.jobs.find_one({"_id": ObjectId(job_id)})
    if not job_doc:
        raise HTTPException(status_code=404, detail="Job posting not found")
    if job_doc.get("employer_id") != current_user["id"] and current_user["role"] != UserRole.ADMIN.value:
        raise HTTPException(status_code=403, detail="Only the requisition owner or admin can configure stages")

    keys = [s.key for s in config_in.stages]
    if len(keys) != len(set(keys)):
        raise HTTPException(status_code=400, detail="Pipeline stage keys must be unique")

    stages_data = [s.model_dump() for s in sorted(config_in.stages, key=lambda s: s.order)]
    await db.jobs.update_one(
        {"_id": ObjectId(job_id)},
        {"$set": {"pipeline_stages": stages_data, "updated_at": datetime.now(timezone.utc)}},
    )
    return stages_data


@router.get("/jobs/{job_id}/reviewers", response_model=List[ReviewerAssignmentResponse])
async def list_job_reviewers(
    job_id: str,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    if not ObjectId.is_valid(job_id):
        raise HTTPException(status_code=400, detail="Invalid Job ID format")
    job_doc = await db.jobs.find_one({"_id": ObjectId(job_id)})
    if not job_doc:
        raise HTTPException(status_code=404, detail="Job posting not found")
    if not _is_job_team_member(job_doc, current_user):
        raise HTTPException(status_code=403, detail="Not authorized to view reviewers")
    return job_doc.get("reviewers") or []


@router.post("/jobs/{job_id}/reviewers", response_model=List[ReviewerAssignmentResponse], status_code=status.HTTP_201_CREATED)
async def assign_job_reviewer(
    job_id: str,
    reviewer_in: ReviewerAssignmentCreate,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    if not ObjectId.is_valid(job_id):
        raise HTTPException(status_code=400, detail="Invalid Job ID format")
    job_doc = await db.jobs.find_one({"_id": ObjectId(job_id)})
    if not job_doc:
        raise HTTPException(status_code=404, detail="Job posting not found")
    if job_doc.get("employer_id") != current_user["id"] and current_user["role"] != UserRole.ADMIN.value:
        raise HTTPException(status_code=403, detail="Only the requisition owner or admin can assign reviewers")

    user_doc = None
    if reviewer_in.user_id and ObjectId.is_valid(reviewer_in.user_id):
        user_doc = await db.users.find_one({"_id": ObjectId(reviewer_in.user_id)})
    elif reviewer_in.email:
        user_doc = await db.users.find_one({"email": reviewer_in.email.lower().strip()})
    if not user_doc:
        raise HTTPException(status_code=404, detail="Reviewer user not found")

    reviewer_id = str(user_doc["_id"])
    existing = job_doc.get("reviewers") or []
    filtered = [r for r in existing if r.get("user_id") != reviewer_id]
    filtered.append({
        "user_id": reviewer_id,
        "email": user_doc["email"],
        "full_name": user_doc.get("full_name", user_doc["email"]),
        "role": reviewer_in.role.value,
        "assigned_at": datetime.now(timezone.utc),
    })
    await db.jobs.update_one({"_id": ObjectId(job_id)}, {"$set": {"reviewers": filtered}})
    return filtered


@router.post("/applications/{app_id}/transition")
async def transition_application_stage(
    app_id: str,
    transition_in: StageTransitionRequest,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    app_doc, job_doc = await _get_authorized_app_and_job(app_id, current_user)
    stages = job_doc.get("pipeline_stages") or DEFAULT_PIPELINE_STAGES
    valid_keys = {s["key"] for s in stages}
    if transition_in.target_stage not in valid_keys:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid stage '{transition_in.target_stage}'. Configured stages: {sorted(valid_keys)}",
        )

    current_version = int(app_doc.get("version", 0))
    if transition_in.expected_version is not None and transition_in.expected_version != current_version:
        raise HTTPException(
            status_code=409,
            detail="Application was updated by another reviewer. Refresh before moving stages.",
        )

    from_stage = app_doc.get("status", "applied")
    now = datetime.now(timezone.utc)
    result = await db.applications.update_one(
        {"_id": ObjectId(app_id), "version": app_doc.get("version", 0)}
        if "version" in app_doc
        else {"_id": ObjectId(app_id)},
        {
            "$set": {"status": transition_in.target_stage, "updated_at": now},
            "$inc": {"version": 1},
        },
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=409, detail="Concurrent update detected. Please refresh.")

    await _record_audit_event(
        app_id,
        "stage_transition",
        current_user,
        from_stage=from_stage,
        to_stage=transition_in.target_stage,
        details=transition_in.note,
    )
    # Candidate-safe notification hook
    await db.notifications.insert_one({
        "user_id": app_doc["seeker_id"],
        "type": "application_stage_changed",
        "title": f"Application update for {app_doc.get('job_title', 'role')}",
        "message": f"Your application moved to '{transition_in.target_stage}'.",
        "read": False,
        "created_at": now,
    })

    updated = await db.applications.find_one({"_id": ObjectId(app_id)})
    updated["id"] = str(updated["_id"])
    return updated


@router.get("/applications/{app_id}/history", response_model=List[AuditEventResponse])
async def get_application_history(
    app_id: str,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    await _get_authorized_app_and_job(app_id, current_user)
    cursor = db.pipeline_audit_events.find({"application_id": app_id}).sort("created_at", -1)
    events = []
    async for ev in cursor:
        ev["id"] = str(ev["_id"])
        events.append(ev)
    return events


@router.post("/applications/{app_id}/scorecards", response_model=ScorecardResponse, status_code=status.HTTP_201_CREATED)
async def submit_scorecard(
    app_id: str,
    scorecard_in: ScorecardCreate,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    await _get_authorized_app_and_job(app_id, current_user)
    now = datetime.now(timezone.utc)
    doc = {
        "application_id": app_id,
        "reviewer_id": current_user["id"],
        "reviewer_name": current_user.get("full_name", "Reviewer"),
        "competencies": [c.model_dump() for c in scorecard_in.competencies],
        "overall_recommendation": scorecard_in.overall_recommendation.value,
        "summary": scorecard_in.summary,
        "created_at": now,
    }
    res = await db.scorecards.insert_one(doc)
    await _record_audit_event(
        app_id,
        "scorecard_submitted",
        current_user,
        details=f"Recommendation: {scorecard_in.overall_recommendation.value}",
    )
    doc["id"] = str(res.inserted_id)
    return doc


@router.get("/applications/{app_id}/scorecards", response_model=List[ScorecardResponse])
async def list_scorecards(
    app_id: str,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    await _get_authorized_app_and_job(app_id, current_user)
    cursor = db.scorecards.find({"application_id": app_id}).sort("created_at", -1)
    items = []
    async for doc in cursor:
        doc["id"] = str(doc["_id"])
        items.append(doc)
    return items


@router.post("/applications/{app_id}/notes", response_model=ApplicationNoteResponse, status_code=status.HTTP_201_CREATED)
async def add_application_note(
    app_id: str,
    note_in: ApplicationNoteCreate,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    await _get_authorized_app_and_job(app_id, current_user)
    now = datetime.now(timezone.utc)
    doc = {
        "application_id": app_id,
        "author_id": current_user["id"],
        "author_name": current_user.get("full_name", "Reviewer"),
        "content": note_in.content,
        "visibility": note_in.visibility.value,
        "created_at": now,
    }
    res = await db.application_notes.insert_one(doc)
    await _record_audit_event(
        app_id,
        "note_added",
        current_user,
        details=f"Visibility: {note_in.visibility.value}",
    )
    doc["id"] = str(res.inserted_id)
    return doc


@router.get("/applications/{app_id}/notes", response_model=List[ApplicationNoteResponse])
async def list_application_notes(
    app_id: str,
    current_user: dict = Depends(get_current_user),
):
    if not ObjectId.is_valid(app_id):
        raise HTTPException(status_code=400, detail="Invalid Application ID format")
    app_doc = await db.applications.find_one({"_id": ObjectId(app_id)})
    if not app_doc:
        raise HTTPException(status_code=404, detail="Application not found")

    query: dict = {"application_id": app_id}
    if app_doc["seeker_id"] == current_user["id"] and current_user.get("role") == UserRole.JOB_SEEKER.value:
        query["visibility"] = NoteVisibility.CANDIDATE_VISIBLE.value
    else:
        job_doc = await db.jobs.find_one({"_id": ObjectId(app_doc["job_id"])})
        if not job_doc or not _is_job_team_member(job_doc, current_user):
            raise HTTPException(status_code=403, detail="Not authorized to view notes")

    cursor = db.application_notes.find(query).sort("created_at", -1)
    notes = []
    async for doc in cursor:
        doc["id"] = str(doc["_id"])
        notes.append(doc)
    return notes


@router.post("/applications/{app_id}/tasks", response_model=PipelineTaskResponse, status_code=status.HTTP_201_CREATED)
async def create_pipeline_task(
    app_id: str,
    task_in: PipelineTaskCreate,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    await _get_authorized_app_and_job(app_id, current_user)
    assignee_name = None
    if task_in.assignee_id and ObjectId.is_valid(task_in.assignee_id):
        assignee = await db.users.find_one({"_id": ObjectId(task_in.assignee_id)})
        if assignee:
            assignee_name = assignee.get("full_name")
    now = datetime.now(timezone.utc)
    doc = {
        "application_id": app_id,
        "title": task_in.title,
        "assignee_id": task_in.assignee_id,
        "assignee_name": assignee_name,
        "due_date": task_in.due_date,
        "interview_plan": task_in.interview_plan,
        "status": "pending",
        "created_by": current_user["id"],
        "created_at": now,
    }
    res = await db.pipeline_tasks.insert_one(doc)
    await _record_audit_event(app_id, "task_created", current_user, details=task_in.title)
    doc["id"] = str(res.inserted_id)
    return doc


@router.get("/applications/{app_id}/tasks", response_model=List[PipelineTaskResponse])
async def list_pipeline_tasks(
    app_id: str,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    await _get_authorized_app_and_job(app_id, current_user)
    cursor = db.pipeline_tasks.find({"application_id": app_id}).sort("created_at", -1)
    tasks = []
    async for doc in cursor:
        doc["id"] = str(doc["_id"])
        tasks.append(doc)
    return tasks


@router.patch("/tasks/{task_id}", response_model=PipelineTaskResponse)
async def update_pipeline_task(
    task_id: str,
    task_in: PipelineTaskUpdate,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    if not ObjectId.is_valid(task_id):
        raise HTTPException(status_code=400, detail="Invalid Task ID format")
    task_doc = await db.pipeline_tasks.find_one({"_id": ObjectId(task_id)})
    if not task_doc:
        raise HTTPException(status_code=404, detail="Task not found")
    await _get_authorized_app_and_job(task_doc["application_id"], current_user)

    await db.pipeline_tasks.update_one(
        {"_id": ObjectId(task_id)},
        {"$set": {"status": task_in.status}},
    )
    updated = await db.pipeline_tasks.find_one({"_id": ObjectId(task_id)})
    updated["id"] = str(updated["_id"])
    return updated
