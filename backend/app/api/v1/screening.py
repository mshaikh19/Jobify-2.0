"""API endpoints for AI-assisted screening."""

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, Depends, Query, status
from pydantic import BaseModel, Field

from app.api.deps import get_current_user, require_roles
from app.schemas.screening import (
    AIScreeningReport,
    AIScreeningRequest,
    ScreeningQuestionResponse,
    ScreeningReportStatus,
    ScreeningTrigger,
    ScreeningGenerateRequest,
    ScreeningRegenerateRequest,
    ScreeningOverrideRequest,
    ScreeningErrorReportRequest,
    ScreeningReportResponse,
    ScreeningReportOverride,
    ScreeningReportHistoryEntry,
)
from app.services.screening_agent import (
    screening_service,
    save_screening_report,
    get_screening_report,
    save_report_override,
    regenerate_report,
    report_error,
    get_screening_history,
    get_review_queue as get_review_queue_svc,
    get_screening_stats,
)

router = APIRouter(prefix="/screening", tags=["AI Screening"])


class ScreeningRejectRequest(BaseModel):
    """Body for rejecting a candidate after reviewing a screening report."""

    reason: str = Field("", max_length=1000)


@router.post("/generate", response_model=ScreeningReportResponse)
async def generate_screening_report(
    request: ScreeningGenerateRequest,
    current_user: dict = Depends(require_roles(["employer", "admin"])),
):
    """Generate an AI screening report for an application."""
    try:
        # Verify user has access to this application
        # Fetch application
        from app.core.database import db
        from bson import ObjectId

        if not ObjectId.is_valid(request.application_id):
            raise HTTPException(status_code=400, detail="Invalid application ID")

        app_doc = await db.applications.find_one({"_id": ObjectId(request.application_id)})
        if not app_doc:
            raise HTTPException(status_code=404, detail="Application not found")
        
        # Check if user owns the job
        job_doc = await db.jobs.find_one({"_id": ObjectId(app_doc["job_id"])})
        if not job_doc:
            raise HTTPException(status_code=404, detail="Job not found")
        
        if str(job_doc.get("employer_id")) != str(current_user["id"]) and current_user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Not authorized to screen candidates for this job")
        
        # Check if report already exists and force_regenerate is false
        existing_report = await get_screening_report(request.application_id)
        if existing_report and not request.force_regenerate:
            return ScreeningReportResponse(
                report=existing_report,
                can_regenerate=True,
                can_override=True,
            )
        
        # Get screening questions from job
        screening_questions = job_doc.get("screening_questions", [])
        
        # Get candidate responses from application
        candidate_responses = []
        for answer in app_doc.get("screening_answers", []):
            candidate_responses.append({
                "question_id": answer.get("question_id", ""),
                "answer": answer.get("answer", ""),
                "question_type": "text",
            })
        
        # Detect prompt injection in responses
        from app.services.screening_agent import detect_prompt_injection
        for resp in candidate_responses:
            is_injection, patterns = detect_prompt_injection(resp["answer"])
            if is_injection:
                # Log but don't block - just flag for review
                pass
        
        report = await screening_service.generate_screening_report(
            application_id=request.application_id,
            job_id=str(job_doc["_id"]),
            candidate_id=app_doc["seeker_id"],
            candidate_responses=[ScreeningQuestionResponse(
                question_id=r["question_id"],
                question="",
                answer=r["answer"],
                question_type=r["question_type"],
            ) for r in candidate_responses],
            job_description=job_doc.get("description", ""),
            screening_questions=screening_questions,
            trigger=ScreeningTrigger.APPLICATION_SUBMITTED,
        )
        
        return ScreeningReportResponse(
            report=report,
            can_regenerate=True,
            can_override=True,
        )
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Screening generation failed: {str(e)}")


@router.post("/regenerate", response_model=ScreeningReportResponse)
async def regenerate_screening_report(
    request: ScreeningRegenerateRequest,
    current_user: dict = Depends(require_roles(["employer", "admin"])),
):
    """Regenerate an AI screening report with optional modified parameters."""
    try:
        # Verify user has access to this application
        from app.core.database import db
        from bson import ObjectId
        
        if not ObjectId.is_valid(request.application_id):
            raise HTTPException(status_code=400, detail="Invalid application ID")

        app_doc = await db.applications.find_one({"_id": ObjectId(request.application_id)})
        if not app_doc:
            raise HTTPException(status_code=404, detail="Application not found")
        
        job_doc = await db.jobs.find_one({"_id": ObjectId(app_doc["job_id"])})
        if not job_doc:
            raise HTTPException(status_code=404, detail="Job not found")
        
        if str(job_doc.get("employer_id")) != str(current_user["id"]) and current_user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Not authorized to screen candidates for this job")
        
        report = await regenerate_report(
            application_id=request.application_id,
            reason=request.reason,
            performed_by=str(current_user["id"]),
        )
        
        return ScreeningReportResponse(
            report=report,
            can_regenerate=True,
            can_override=True,
        )
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Regeneration failed: {str(e)}")


@router.post("/override", response_model=ScreeningReportResponse)
async def override_screening_report(
    request: ScreeningOverrideRequest,
    current_user: dict = Depends(require_roles(["employer", "admin"])),
):
    """Override an AI screening report with human corrections."""
    try:
        # Verify user has access to this application
        from app.core.database import db
        from bson import ObjectId
        
        if not ObjectId.is_valid(request.application_id):
            raise HTTPException(status_code=400, detail="Invalid application ID")

        app_doc = await db.applications.find_one({"_id": ObjectId(request.application_id)})
        if not app_doc:
            raise HTTPException(status_code=404, detail="Application not found")
        
        job_doc = await db.jobs.find_one({"_id": ObjectId(app_doc["job_id"])})
        if not job_doc:
            raise HTTPException(status_code=404, detail="Job not found")
        
        if str(job_doc.get("employer_id")) != str(current_user["id"]) and current_user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Not authorized to override screening for this job")
        
        report = await save_report_override(
            application_id=request.application_id,
            overridden_by=str(current_user["id"]),
            overridden_fields=request.overridden_fields,
            notes=request.notes,
        )
        
        return ScreeningReportResponse(
            report=report,
            can_regenerate=True,
            can_override=True,
        )
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Override failed: {str(e)}")


@router.post("/report-error", status_code=status.HTTP_201_CREATED)
async def report_screening_error(
    request: ScreeningErrorReportRequest,
    current_user: dict = Depends(get_current_user),
):
    """Report an error in a screening report (hallucination, bias, privacy, etc.)."""
    try:
        from app.core.database import db
        from bson import ObjectId
        
        if not ObjectId.is_valid(request.application_id):
            raise HTTPException(status_code=400, detail="Invalid application ID")

        app_doc = await db.applications.find_one({"_id": ObjectId(request.application_id)})
        if not app_doc:
            raise HTTPException(status_code=404, detail="Application not found")
        
        # Any authenticated user can report errors
        error_report = await report_error(
            application_id=request.application_id,
            error_type=request.error_type,
            description=request.description,
            affected_field=request.affected_field,
            reported_by=str(current_user.get("id", "")),
        )
        
        return error_report
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error reporting failed: {str(e)}")


@router.get("/report/{application_id}", response_model=ScreeningReportResponse)
async def get_screening_report_endpoint(
    application_id: str,
    current_user: dict = Depends(require_roles(["employer", "admin"])),
):
    """Get the screening report for an application."""
    try:
        from app.core.database import db
        from bson import ObjectId
        
        if not ObjectId.is_valid(application_id):
            raise HTTPException(status_code=400, detail="Invalid application ID")

        app_doc = await db.applications.find_one({"_id": ObjectId(application_id)})
        if not app_doc:
            raise HTTPException(status_code=404, detail="Application not found")
        
        job_doc = await db.jobs.find_one({"_id": ObjectId(app_doc["job_id"])})
        if not job_doc:
            raise HTTPException(status_code=404, detail="Job not found")
        
        if str(job_doc.get("employer_id")) != str(current_user["id"]) and current_user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Not authorized to view screening for this job")
        
        report = await get_screening_report(application_id)
        if not report:
            raise HTTPException(status_code=404, detail="Screening report not found")
        
        return ScreeningReportResponse(
            report=report,
            can_regenerate=True,
            can_override=True,
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch report: {str(e)}")


@router.get("/history/{application_id}", response_model=List[Dict[str, Any]])
async def get_screening_history_endpoint(
    application_id: str,
    current_user: dict = Depends(require_roles(["employer", "admin"])),
):
    """Get the history of a screening report (generations, regenerations, overrides)."""
    try:
        from app.core.database import db
        from bson import ObjectId
        
        if not ObjectId.is_valid(application_id):
            raise HTTPException(status_code=400, detail="Invalid application ID")

        app_doc = await db.applications.find_one({"_id": ObjectId(application_id)})
        if not app_doc:
            raise HTTPException(status_code=404, detail="Application not found")
        
        job_doc = await db.jobs.find_one({"_id": ObjectId(app_doc["job_id"])})
        if not job_doc:
            raise HTTPException(status_code=404, detail="Job not found")
        
        if str(job_doc.get("employer_id")) != str(current_user["id"]) and current_user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Not authorized to view history for this job")
        
        history = await get_screening_history(application_id)
        return history
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch history: {str(e)}")


# ============================================================================
# Recruiter UI: Review Queue
# ============================================================================

@router.get("/review-queue", response_model=List[Dict[str, Any]])
async def get_review_queue(
    status: Optional[str] = Query(None),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    min_score: Optional[float] = Query(None, ge=0, le=100),
    max_score: Optional[float] = Query(None, ge=0, le=100),
    current_user: dict = Depends(require_roles(["employer", "admin"])),
):
    """Get a queue of screening reports needing recruiter review.

    Employees see only their own requisitions; admins see the whole platform.
    """
    queue = await get_review_queue_svc(
        current_user,
        status=status,
        limit=limit,
        offset=offset,
        min_score=min_score,
        max_score=max_score,
    )
    return queue


@router.post("/{application_id}/approve")
async def approve_screening_report(
    application_id: str,
    current_user: dict = Depends(require_roles(["employer", "admin"])),
):
    """Approve a screening report and advance the candidate."""
    from app.core.database import db
    from bson import ObjectId
    from app.services.application_workflow import (
        ApplicationStatus,
        build_status_event,
        status_label,
        utcnow,
    )

    if not ObjectId.is_valid(application_id):
        raise HTTPException(status_code=400, detail="Invalid application ID")
    
    app_doc = await db.applications.find_one({"_id": ObjectId(application_id)})
    if not app_doc:
        raise HTTPException(status_code=404, detail="Application not found")
    
    job_doc = await db.jobs.find_one({"_id": ObjectId(app_doc["job_id"])})
    if not job_doc:
        raise HTTPException(status_code=404, detail="Job not found")
    
    if str(job_doc.get("employer_id")) != str(current_user["id"]) and current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to approve screening for this job")
    
    # Update application status to reviewed (never move a candidate backwards
    # if they have already advanced past the review stage).
    now = utcnow()
    current_status = app_doc.get("status")
    if current_status in (
        ApplicationStatus.REVIEWED.value,
        ApplicationStatus.INTERVIEWING.value,
        ApplicationStatus.ACCEPTED.value,
    ):
        next_status = current_status
        next_stage_name = app_doc.get("current_stage_name") or status_label(current_status)
    else:
        next_status = ApplicationStatus.REVIEWED.value
        next_stage_name = "Under review"

    event = build_status_event(
        next_status,
        actor_id=current_user["id"],
        actor_role="recruiter",
        note="Screening report approved - candidate advanced to review",
        at=now,
    )
    
    await db.applications.update_one(
        {"_id": ObjectId(application_id)},
        {
            "$set": {
                "status": next_status,
                "current_stage_name": next_stage_name,
                "updated_at": now,
            },
            "$push": {"status_history": event},
        },
    )

    # Mark the report as handled so it drops out of the review queue.
    await db.screening_reports.update_one(
        {"application_id": application_id},
        {
            "$set": {
                "review_outcome": "approved",
                "reviewed_at": now,
                "reviewed_by": current_user["id"],
                "updated_at": now,
            }
        },
    )

    return {"status": "approved", "application_id": application_id}


@router.post("/{application_id}/reject")
async def reject_screening_report(
    application_id: str,
    request: ScreeningRejectRequest,
    current_user: dict = Depends(require_roles(["employer", "admin"])),
):
    """Reject a screening report and reject the candidate."""
    from app.core.database import db
    from bson import ObjectId
    from app.services.application_workflow import (
        ApplicationStatus,
        build_status_event,
        utcnow,
    )

    reason = request.reason.strip()

    if not ObjectId.is_valid(application_id):
        raise HTTPException(status_code=400, detail="Invalid application ID")
    
    app_doc = await db.applications.find_one({"_id": ObjectId(application_id)})
    if not app_doc:
        raise HTTPException(status_code=404, detail="Application not found")
    
    job_doc = await db.jobs.find_one({"_id": ObjectId(app_doc["job_id"])})
    if not job_doc:
        raise HTTPException(status_code=404, detail="Job not found")
    
    if str(job_doc.get("employer_id")) != str(current_user["id"]) and current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to reject screening for this job")
    
    # Update application status to rejected
    now = utcnow()
    event = build_status_event(
        ApplicationStatus.REJECTED.value,
        actor_id=current_user["id"],
        actor_role="recruiter",
        note=reason or "Screening report rejected",
        at=now,
    )
    
    await db.applications.update_one(
        {"_id": ObjectId(application_id)},
        {
            "$set": {
                "status": ApplicationStatus.REJECTED.value,
                "current_stage_name": "Not selected",
                "updated_at": now,
            },
            "$push": {"status_history": event},
        },
    )

    # Mark the report as handled so it drops out of the review queue.
    await db.screening_reports.update_one(
        {"application_id": application_id},
        {
            "$set": {
                "review_outcome": "rejected",
                "review_notes": reason,
                "reviewed_at": now,
                "reviewed_by": current_user["id"],
                "updated_at": now,
            }
        },
    )

    return {"status": "rejected", "application_id": application_id, "reason": reason}


@router.get("/stats", response_model=Dict[str, Any])
async def get_screening_stats_endpoint(
    current_user: dict = Depends(require_roles(["employer", "admin"])),
):
    """Get screening statistics for the recruiter dashboard."""
    stats = await get_screening_stats(current_user)
    return stats