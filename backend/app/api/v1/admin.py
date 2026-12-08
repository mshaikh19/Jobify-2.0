"""Admin API routes for system administration, audit, and operational controls."""

import csv
import io
from datetime import datetime, timezone
from typing import List, Optional, Dict, Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse

from bson import ObjectId

from app.api.deps import get_current_user, require_roles
from app.schemas.user import UserRole
from app.schemas.audit import (
    AuditEventListResponse,
    AuditEventFilter,
    AuditEventResponse,
    AuditSeverity,
    AuditActionCategory,
)
from app.schemas.admin_controls import (
    SystemHealthResponse,
    DatabaseHealthResponse,
    FailedDocumentsResponse,
    NotificationFailuresResponse,
    AbuseReport,
    AbuseReportCreate,
    AbuseReportUpdate,
    AbuseReportsResponse,
    AbuseReportStats,
    ModelHealthResponse,
    AdminActionRequest,
    AdminActionResponse,
)
from app.services.audit_service import audit_service
from app.services.admin_controls import admin_controls_service
from app.services.analytics_service import analytics_service
from app.schemas.analytics import TimeRange


router = APIRouter(prefix="/admin", tags=["Admin Portal"])


# ============================================================================
# User Management (existing)
# ============================================================================

from typing import List, Optional, Dict, Any


def _is_onboarding_complete(user_doc: dict) -> bool:
    """Determine whether a user has completed onboarding."""
    if bool(user_doc.get("onboarding_complete")):
        return True

    role = user_doc.get("role", "job_seeker")
    has_name = bool(str(user_doc.get("full_name") or "").strip())
    has_email = bool(str(user_doc.get("email") or "").strip())
    has_avatar = bool(str(user_doc.get("avatar_url") or "").strip())

    if role == "employer":
        has_company = bool(str(user_doc.get("company_name") or "").strip())
        has_contact = bool(str(user_doc.get("phone") or "").strip()) or has_email
        return has_name and has_email and has_company and has_contact and has_avatar

    # Job seeker: require core profile signals collected by onboarding.
    has_contact = bool(str(user_doc.get("phone") or "").strip())
    has_location = any(bool(str(user_doc.get(f) or "").strip()) for f in ["location", "city", "state", "country"])
    has_career = bool(str(user_doc.get("career_level") or "").strip()) or bool(str(user_doc.get("experience_level") or "").strip()) or bool(str(user_doc.get("experience") or "").strip())
    skills = user_doc.get("skills") or []
    has_skills = isinstance(skills, list) and len(skills) > 0
    has_education = any(bool(str(user_doc.get(f) or "").strip()) for f in ["institution_name", "degree", "education", "field_of_study"])
    return has_name and has_email and has_contact and has_location and has_career and (has_skills or has_education) and has_avatar


@router.get("/users", response_model=Dict[str, Any])
async def list_users(
    role: Optional[UserRole] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=1000),
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    from app.core.database import db
    
    query = {}
    if role:
        query["role"] = role.value
    
    # Exclude current admin from the list
    query["_id"] = {"$ne": ObjectId(current_user["id"])}
        
    # Get total count
    total = await db.users.count_documents(query)
    
    # Get paginated users
    cursor = db.users.find(query).sort("created_at", -1).skip(skip).limit(limit)
    users = []
    async for user in cursor:
        user["id"] = str(user["_id"])
        user.pop("_id", None)
        # Never expose secrets or internal auth identifiers to the admin UI.
        for sensitive_field in (
            "password_hash",
            "password",  # legacy bcrypt field used by seeded demo accounts
            "google_id",
            "reset_token",
            "reset_token_expires",
            "verification_token",
            "otp",
            "otp_expires",
        ):
            user.pop(sensitive_field, None)
        # Determine active status: user must be active AND have completed onboarding
        onboarding_done = _is_onboarding_complete(user)
        user["is_active"] = user.get("is_active", True) and onboarding_done
        user["onboarding_complete"] = onboarding_done
        users.append(user)
    
    return {
        "items": users,
        "total": total,
        "skip": skip,
        "limit": limit,
    }


@router.get("/employers", response_model=Dict[str, Any])
async def list_employers(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """List employer accounts together with their requisition counts.

    Doing this server-side avoids paging the public jobs endpoint (which only
    exposes published roles) and then miscounting drafts or closed roles.
    """
    from app.core.database import db

    query = {"role": UserRole.EMPLOYER.value}
    total = await db.users.count_documents(query)

    job_counts: Dict[str, Dict[str, int]] = {}
    pipeline = [
        {
            "$group": {
                "_id": "$employer_id",
                "jobs_count": {"$sum": 1},
                "active_jobs_count": {
                    "$sum": {
                        "$cond": [
                            {"$in": ["$status", ["active", "published"]]},
                            1,
                            0,
                        ]
                    }
                },
            }
        }
    ]
    async for row in db.jobs.aggregate(pipeline):
        job_counts[str(row["_id"])] = {
            "jobs_count": row.get("jobs_count", 0),
            "active_jobs_count": row.get("active_jobs_count", 0),
        }

    items = []
    cursor = db.users.find(query).sort("created_at", -1).skip(skip).limit(limit)
    async for user in cursor:
        user_id = str(user["_id"])
        counts = job_counts.get(user_id, {})
        items.append(
            {
                "id": user_id,
                "full_name": user.get("full_name"),
                "email": user.get("email"),
                "company_name": user.get("company_name") or user.get("full_name"),
                "phone": user.get("phone"),
                "avatar_url": user.get("avatar_url"),
                "is_active": user.get("is_active", True),
                "created_at": user.get("created_at"),
                "jobs_count": counts.get("jobs_count", 0),
                "active_jobs_count": counts.get("active_jobs_count", 0),
            }
        )

    return {"items": items, "total": total, "skip": skip, "limit": limit}


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(
    user_id: str,
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    from app.core.database import db
    from app.schemas.user import UserRole
    
    if not ObjectId.is_valid(user_id):
        raise HTTPException(status_code=400, detail="Invalid User ID format")
        
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    if user["_id"] == ObjectId(current_user["id"]):
        raise HTTPException(status_code=400, detail="Admins cannot delete their own account.")
        
    await db.users.delete_one({"_id": ObjectId(user_id)})
    if user.get("role") == UserRole.EMPLOYER.value:
        await db.jobs.delete_many({"employer_id": user_id})
    elif user.get("role") == UserRole.JOB_SEEKER.value:
        await db.applications.delete_many({"seeker_id": user_id})
        await db.saved_jobs.delete_many({"user_id": user_id})
        
    return None


@router.patch("/users/{user_id}/toggle-status")
async def toggle_user_status(
    user_id: str,
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Toggle user active/inactive status."""
    from app.core.database import db
    
    if not ObjectId.is_valid(user_id):
        raise HTTPException(status_code=400, detail="Invalid User ID format")
    
    if ObjectId(user_id) == ObjectId(current_user["id"]):
        raise HTTPException(status_code=400, detail="Cannot modify your own status.")
        
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    new_status = not user.get("is_active", True)
    await db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"is_active": new_status}}
    )
    
    return {"id": user_id, "is_active": new_status}

@router.get("/audit", response_model=AuditEventListResponse)
async def get_audit_events(
    actor_id: Optional[str] = Query(None),
    actor_role: Optional[str] = Query(None),
    action: Optional[str] = Query(None),
    category: Optional[AuditActionCategory] = Query(None),
    severity: Optional[AuditSeverity] = Query(None),
    resource_type: Optional[str] = Query(None),
    resource_id: Optional[str] = Query(None),
    organization_id: Optional[str] = Query(None),
    success: Optional[bool] = Query(None),
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Get audit events with filtering and pagination."""
    filter_params = AuditEventFilter(
        actor_id=actor_id,
        actor_role=actor_role,
        action=action,
        category=category,
        severity=severity,
        resource_type=resource_type,
        resource_id=resource_id,
        organization_id=organization_id,
        success=success,
        start_date=start_date,
        end_date=end_date,
        page=page,
        page_size=page_size,
    )
    
    return await audit_service.get_events(filter_params)


@router.get("/audit/{event_id}", response_model=AuditEventResponse)
async def get_audit_event(
    event_id: str,
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Get a single audit event by ID."""
    event = await audit_service.get_event_by_id(event_id)
    if not event:
        raise HTTPException(status_code=404, detail="Audit event not found")
    return event


@router.get("/audit/resource/{resource_type}/{resource_id}", response_model=List[AuditEventResponse])
async def get_audit_events_for_resource(
    resource_type: str,
    resource_id: str,
    limit: int = Query(50, ge=1, le=200),
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Get all audit events for a specific resource."""
    return await audit_service.get_events_for_resource(resource_type, resource_id, limit)


@router.get("/audit/actor/{actor_id}", response_model=List[AuditEventResponse])
async def get_actor_activity(
    actor_id: str,
    limit: int = Query(100, ge=1, le=500),
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Get recent activity for an actor."""
    return await audit_service.get_actor_activity(actor_id, limit)


@router.post("/audit/export")
async def export_audit_events(
    filter_params: AuditEventFilter,
    format: str = Query("csv", pattern="^(csv|json)$"),
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Export audit events as CSV or JSON."""
    events_response = await audit_service.get_events(filter_params)
    events = events_response.events
    
    # Log the export
    await audit_service.log_simple(
        actor_id=current_user["id"],
        actor_role="admin",
        action="audit_export",
        category="data_export",
        resource_type="audit_events",
        metadata={
            "event_count": len(events),
            "format": format,
            "filters": filter_params.model_dump(exclude_none=True),
        },
    )
    
    if format == "csv":
        return _generate_audit_csv(events)
    else:
        return _generate_audit_json(events)


def _generate_audit_csv(events: List[AuditEventResponse]) -> StreamingResponse:
    """Generate CSV for audit events."""
    if not events:
        events = [None]
    
    fieldnames = [
        "id", "timestamp", "actor_id", "actor_role", "action", "category",
        "severity", "resource_type", "resource_id", "organization_id",
        "ip_address", "user_agent", "success", "error_message", "metadata",
    ]
    
    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=fieldnames)
    writer.writeheader()
    
    for event in events:
        if event:
            row = event.model_dump()
            row["metadata"] = str(row.get("metadata", {}))
            writer.writerow(row)
    
    output.seek(0)
    filename = f"audit_events_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}"
    
    return StreamingResponse(
        io.BytesIO(output.getvalue().encode()),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}.csv"},
    )


def _generate_audit_json(events: List[AuditEventResponse]) -> StreamingResponse:
    """Generate JSON for audit events."""
    import json
    data = [e.model_dump() for e in events]
    json_str = json.dumps(data, default=str)
    filename = f"audit_events_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}"
    
    return StreamingResponse(
        io.BytesIO(json_str.encode()),
        media_type="application/json",
        headers={"Content-Disposition": f"attachment; filename={filename}.json"},
    )


# ============================================================================
# System Health & Monitoring
# ============================================================================

@router.get("/health/system", response_model=SystemHealthResponse)
async def get_system_health(
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Get overall system health status."""
    return await admin_controls_service.check_system_health()


@router.get("/health/database", response_model=DatabaseHealthResponse)
async def get_database_health(
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Get database and index health status."""
    return await admin_controls_service.check_database_health()


@router.get("/health/models", response_model=ModelHealthResponse)
async def get_model_health(
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Get AI model health status."""
    return await admin_controls_service.check_model_health()


# ============================================================================
# Failed Document Processing
# ============================================================================

@router.get("/documents/failed", response_model=FailedDocumentsResponse)
async def get_failed_documents(
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Get failed document processing records."""
    return await admin_controls_service.get_failed_documents()


@router.post("/documents/retry", response_model=AdminActionResponse)
async def retry_failed_documents(
    document_ids: Optional[List[str]] = None,
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Retry failed document processing."""
    return await admin_controls_service.retry_failed_documents(document_ids)


# ============================================================================
# Notification Failures
# ============================================================================

@router.get("/notifications/failed", response_model=NotificationFailuresResponse)
async def get_notification_failures(
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Get notification failure records."""
    return await admin_controls_service.get_notification_failures()


@router.post("/notifications/retry", response_model=AdminActionResponse)
async def retry_failed_notifications(
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Retry failed notifications."""
    return await admin_controls_service.retry_failed_notifications()


# ============================================================================
# Abuse Reports
# ============================================================================

@router.post("/abuse-reports", response_model=AbuseReport, status_code=status.HTTP_201_CREATED)
async def create_abuse_report(
    report: AbuseReportCreate,
    current_user: dict = Depends(get_current_user),
):
    """Create an abuse report."""
    return await admin_controls_service.create_abuse_report(
        current_user["id"],
        current_user.get("role", "unknown"),
        report,
    )


@router.get("/abuse-reports", response_model=AbuseReportsResponse)
async def get_abuse_reports(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    status_filter: Optional[str] = Query(None),
    category_filter: Optional[str] = Query(None),
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Get abuse reports with filtering."""
    return await admin_controls_service.get_abuse_reports(page, page_size, status_filter, category_filter)


@router.get("/abuse-reports/stats", response_model=AbuseReportStats)
async def get_abuse_report_stats(
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Get abuse report statistics."""
    return await admin_controls_service.get_abuse_report_stats()


@router.get("/abuse-reports/{report_id}", response_model=AbuseReport)
async def get_abuse_report(
    report_id: str,
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Get a single abuse report."""
    if not ObjectId.is_valid(report_id):
        raise HTTPException(status_code=400, detail="Invalid report ID")
    
    doc = await db.abuse_reports.find_one({"_id": ObjectId(report_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Abuse report not found")
    
    return AbuseReport(**doc, id=str(doc["_id"]))


@router.patch("/abuse-reports/{report_id}", response_model=AbuseReport)
async def update_abuse_report(
    report_id: str,
    update: AbuseReportUpdate,
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Update an abuse report."""
    if not ObjectId.is_valid(report_id):
        raise HTTPException(status_code=400, detail="Invalid report ID")
    
    updated = await admin_controls_service.update_abuse_report(report_id, update)
    if not updated:
        raise HTTPException(status_code=404, detail="Abuse report not found")
    
    return updated


# ============================================================================
# Admin Actions
# ============================================================================

@router.post("/actions", response_model=AdminActionResponse)
async def execute_admin_action(
    request: AdminActionRequest,
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Execute an administrative action."""
    # Log the admin action
    await audit_service.log_simple(
        actor_id=current_user["id"],
        actor_role="admin",
        action=request.action,
        category="admin_action",
        metadata=request.parameters,
    )
    
    return await admin_controls_service.execute_admin_action(request)


@router.post("/indexes/rebuild", response_model=AdminActionResponse)
async def rebuild_indexes(
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Rebuild all database indexes."""
    return await admin_controls_service.rebuild_indexes()


# ============================================================================
# Retention & Cleanup (existing)
# ============================================================================

@router.post("/applications/purge-withdrawn")
async def purge_expired_withdrawals(
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    from app.core.database import db
    from datetime import datetime, timezone
    
    now = datetime.now(timezone.utc)
    result = await db.applications.delete_many(
        {"status": "withdrawn", "retention_until": {"$lte": now}}
    )
    return {"deleted": result.deleted_count, "cutoff": now.isoformat()}


@router.get("/applications/expired-withdrawals")
async def get_expired_withdrawals(
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    from app.core.database import db
    from datetime import datetime, timezone
    
    now = datetime.now(timezone.utc)
    cursor = db.applications.find(
        {"status": "withdrawn", "retention_until": {"$lte": now}},
        {
            "id": 1, "job_id": 1, "job_title": 1, "company_name": 1,
            "seeker_name": 1, "withdrawn_at": 1, "retention_until": 1,
            "withdrawal_reason": 1,
        }
    ).sort("withdrawn_at", -1)
    
    expired = []
    async for doc in cursor:
        doc["id"] = str(doc["_id"])
        doc.pop("_id", None)
        expired.append(doc)
    
    return expired


@router.post("/screening-reports/purge-expired")
async def purge_expired_screening_reports(
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    from app.core.database import db
    from datetime import datetime, timezone
    
    now = datetime.now(timezone.utc)
    result = await db.screening_reports.delete_many(
        {"retention_until": {"$lte": now}}
    )
    return {"deleted": result.deleted_count, "cutoff": now.isoformat()}


@router.get("/screening-reports/expired")
async def get_expired_screening_reports(
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    from app.core.database import db
    from datetime import datetime, timezone
    
    now = datetime.now(timezone.utc)
    cursor = db.screening_reports.find(
        {"retention_until": {"$lte": now}},
        {
            "id": 1, "application_id": 1, "job_id": 1, "candidate_id": 1,
            "status": 1, "created_at": 1, "retention_until": 1,
            "overall_score": 1, "recommendation": 1,
        }
    ).sort("created_at", -1)
    
    expired = []
    async for doc in cursor:
        doc["id"] = str(doc["_id"])
        doc.pop("_id", None)
        expired.append(doc)
    
    return expired


@router.get("/screening-reports/stats")
async def get_screening_report_stats(
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    from app.core.database import db
    from datetime import datetime, timezone
    from app.schemas.screening import ScreeningReportStatus
    
    now = datetime.now(timezone.utc)
    total = await db.screening_reports.count_documents({})
    expired = await db.screening_reports.count_documents({"retention_until": {"$lte": now}})
    active = total - expired

    status_counts = {}
    for status_val in [s.value for s in ScreeningReportStatus]:
        count = await db.screening_reports.count_documents({"status": status_val})
        if count > 0:
            status_counts[status_val] = count

    scored = [
        doc.get("overall_score")
        async for doc in db.screening_reports.find(
            {"overall_score": {"$gt": 0}},
            {"overall_score": 1},
        )
        if isinstance(doc.get("overall_score"), (int, float))
    ]
    avg_score = round((sum(scored) / len(scored)) * 100, 1) if scored else 0.0

    return {
        "total_reports": total,
        "active_reports": active,
        "expired_reports": expired,
        "completed_reports": status_counts.get(ScreeningReportStatus.COMPLETED.value, 0),
        "pending_reports": status_counts.get(ScreeningReportStatus.PENDING.value, 0),
        "generating_reports": status_counts.get(ScreeningReportStatus.GENERATING.value, 0),
        "failed_reports": status_counts.get(ScreeningReportStatus.FAILED.value, 0),
        "overridden_reports": status_counts.get(ScreeningReportStatus.OVERRIDDEN.value, 0),
        "avg_score": avg_score,
        "status_breakdown": status_counts,
        "retention_period_days": 730,
    }


APPLICATION_STATUS_KEYS = (
    "applied",
    "reviewed",
    "interviewing",
    "accepted",
    "rejected",
    "withdrawn",
)


async def _application_status_counts() -> Dict[str, int]:
    """Return a count for every canonical application status.

    Stored documents occasionally contain legacy aliases (for example
    ``screening``/``interview``). Those are folded into their canonical
    counterparts so the admin dashboard does not silently show zeroes.
    """
    from app.core.database import db

    pipeline = [{"$group": {"_id": "$status", "count": {"$sum": 1}}}]
    raw_counts: Dict[str, int] = {}
    async for doc in db.applications.aggregate(pipeline):
        raw_counts[str(doc["_id"] or "applied").lower()] = doc["count"]

    aliases = {
        "screening": "reviewed",
        "under_review": "reviewed",
        "interview": "interviewing",
        "offer": "accepted",
        "hired": "accepted",
    }
    counts = {key: 0 for key in APPLICATION_STATUS_KEYS}
    for status, count in raw_counts.items():
        canonical = aliases.get(status, status)
        if canonical in counts:
            counts[canonical] += count
        else:
            counts["applied"] += count
    return counts


@router.get("/stats")
async def get_system_stats(
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    from app.core.database import db
    from app.schemas.user import UserRole
    
    total_users = await db.users.count_documents({})
    total_seekers = await db.users.count_documents({"role": UserRole.JOB_SEEKER.value})
    total_employers = await db.users.count_documents({"role": UserRole.EMPLOYER.value})
    total_admins = await db.users.count_documents({"role": UserRole.ADMIN.value})
    
    total_jobs = await db.jobs.count_documents({})
    active_jobs = await db.jobs.count_documents({"status": {"$in": ["active", "published"]}})
    closed_jobs = await db.jobs.count_documents({"status": "closed"})
    draft_jobs = await db.jobs.count_documents({"status": "draft"})
    paused_jobs = await db.jobs.count_documents({"status": "paused"})

    total_applications = await db.applications.count_documents({})
    application_counts = await _application_status_counts()

    return {
        "users": {
            "total": total_users,
            "job_seekers": total_seekers,
            "employers": total_employers,
            "admins": total_admins
        },
        "jobs": {
            "total": total_jobs,
            "active": active_jobs,
            "closed": closed_jobs,
            "draft": draft_jobs,
            "paused": paused_jobs
        },
        "applications": {
            "total": total_applications,
            **application_counts,
        }
    }


@router.get("/applications/stats")
async def get_application_stats(
    current_user: dict = Depends(require_roles([UserRole.ADMIN])),
):
    """Get application statistics with the canonical status breakdown."""
    counts = await _application_status_counts()
    return {"total": sum(counts.values()), **counts}


from app.core.database import db