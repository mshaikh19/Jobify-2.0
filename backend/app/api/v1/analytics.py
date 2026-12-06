"""Analytics API routes for hiring metrics."""

import csv
import io
from datetime import datetime, timezone
from typing import Optional, List

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from fastapi.responses import StreamingResponse

from app.api.deps import get_current_user, require_roles
from app.schemas.user import UserRole
from app.schemas.analytics import (
    TimeRange,
    FunnelMetricsResponse,
    SourceEffectivenessResponse,
    ReviewerWorkloadResponse,
    TimeToFillResponse,
    ConversionRatesResponse,
    AnalyticsExportRequest,
    DashboardMetricsResponse,
)
from app.services.analytics_service import analytics_service
from app.services.audit_service import audit_service, log_data_export, AuditActions


router = APIRouter(prefix="/analytics", tags=["Analytics"])


def _get_organization_id(current_user: dict) -> str:
    """Get organization ID for the current user."""
    if current_user.get("role") == "employer":
        return current_user["id"]
    elif current_user.get("role") == "admin":
        return current_user["id"]
    else:
        # For job seekers, they can only see their own applications
        raise HTTPException(status_code=403, detail="Only employers and admins can access organization analytics")


def _calculate_period(
    time_range: TimeRange = TimeRange.LAST_30_DAYS,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
):
    """Calculate metric period from query params."""
    return analytics_service._calculate_date_range(time_range, start_date, end_date)


@router.get("/dashboard", response_model=DashboardMetricsResponse)
async def get_dashboard_metrics(
    time_range: TimeRange = Query(TimeRange.LAST_30_DAYS),
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    """Get employer dashboard metrics summary."""
    organization_id = _get_organization_id(current_user)
    period = _calculate_period(time_range, start_date, end_date)
    
    # Log audit event
    await audit_service.log_simple(
        actor_id=current_user["id"],
        actor_role=current_user["role"],
        action=AuditActions.ANALYTICS_VIEW,
        category="data_access",
        resource_type="dashboard",
        resource_id=organization_id,
        organization_id=organization_id,
        metadata={"time_range": time_range.value},
    )
    
    return await analytics_service.get_dashboard_metrics(organization_id, period)


@router.get("/funnel", response_model=FunnelMetricsResponse)
async def get_funnel_metrics(
    time_range: TimeRange = Query(TimeRange.LAST_30_DAYS),
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    """Get funnel metrics for the organization."""
    organization_id = _get_organization_id(current_user)
    period = _calculate_period(time_range, start_date, end_date)
    
    await audit_service.log_simple(
        actor_id=current_user["id"],
        actor_role=current_user["role"],
        action=AuditActions.ANALYTICS_VIEW,
        category="data_access",
        resource_type="funnel_metrics",
        resource_id=organization_id,
        organization_id=organization_id,
        metadata={"time_range": time_range.value},
    )
    
    return await analytics_service.get_funnel_metrics(organization_id, period)


@router.get("/source-effectiveness", response_model=SourceEffectivenessResponse)
async def get_source_effectiveness(
    time_range: TimeRange = Query(TimeRange.LAST_30_DAYS),
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    """Get source effectiveness metrics."""
    organization_id = _get_organization_id(current_user)
    period = _calculate_period(time_range, start_date, end_date)
    
    await audit_service.log_simple(
        actor_id=current_user["id"],
        actor_role=current_user["role"],
        action=AuditActions.ANALYTICS_VIEW,
        category="data_access",
        resource_type="source_effectiveness",
        resource_id=organization_id,
        organization_id=organization_id,
        metadata={"time_range": time_range.value},
    )
    
    return await analytics_service.get_source_effectiveness(organization_id, period)


@router.get("/reviewer-workload", response_model=ReviewerWorkloadResponse)
async def get_reviewer_workload(
    time_range: TimeRange = Query(TimeRange.LAST_30_DAYS),
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    """Get reviewer workload metrics."""
    organization_id = _get_organization_id(current_user)
    period = _calculate_period(time_range, start_date, end_date)
    
    await audit_service.log_simple(
        actor_id=current_user["id"],
        actor_role=current_user["role"],
        action=AuditActions.ANALYTICS_VIEW,
        category="data_access",
        resource_type="reviewer_workload",
        resource_id=organization_id,
        organization_id=organization_id,
        metadata={"time_range": time_range.value},
    )
    
    return await analytics_service.get_reviewer_workload(organization_id, period)


@router.get("/time-to-fill", response_model=TimeToFillResponse)
async def get_time_to_fill(
    time_range: TimeRange = Query(TimeRange.LAST_30_DAYS),
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    """Get time-to-fill metrics."""
    organization_id = _get_organization_id(current_user)
    period = _calculate_period(time_range, start_date, end_date)
    
    await audit_service.log_simple(
        actor_id=current_user["id"],
        actor_role=current_user["role"],
        action=AuditActions.ANALYTICS_VIEW,
        category="data_access",
        resource_type="time_to_fill",
        resource_id=organization_id,
        organization_id=organization_id,
        metadata={"time_range": time_range.value},
    )
    
    return await analytics_service.get_time_to_fill(organization_id, period)


@router.get("/conversion-rates", response_model=ConversionRatesResponse)
async def get_conversion_rates(
    time_range: TimeRange = Query(TimeRange.LAST_30_DAYS),
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    """Get conversion rates between stages."""
    organization_id = _get_organization_id(current_user)
    period = _calculate_period(time_range, start_date, end_date)
    
    await audit_service.log_simple(
        actor_id=current_user["id"],
        actor_role=current_user["role"],
        action=AuditActions.ANALYTICS_VIEW,
        category="data_access",
        resource_type="conversion_rates",
        resource_id=organization_id,
        organization_id=organization_id,
        metadata={"time_range": time_range.value},
    )
    
    return await analytics_service.get_conversion_rates(organization_id, period)


@router.post("/export")
async def export_analytics(
    export_request: AnalyticsExportRequest,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    """Export analytics data as CSV or JSON."""
    organization_id = _get_organization_id(current_user)
    
    if export_request.organization_id and export_request.organization_id != organization_id:
        if current_user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Cannot export data for other organizations")
        organization_id = export_request.organization_id
    
    period = MetricPeriod(
        start_date=export_request.start_date,
        end_date=export_request.end_date,
        range=TimeRange.CUSTOM,
    )
    
    # Get the requested report
    if export_request.report_type == "funnel":
        data = await analytics_service.get_funnel_metrics(organization_id, period)
        rows = _funnel_to_rows(data)
        filename = f"funnel_metrics_{organization_id}_{export_request.start_date.date()}_{export_request.end_date.date()}"
    elif export_request.report_type == "source_effectiveness":
        data = await analytics_service.get_source_effectiveness(organization_id, period)
        rows = _source_effectiveness_to_rows(data)
        filename = f"source_effectiveness_{organization_id}_{export_request.start_date.date()}_{export_request.end_date.date()}"
    elif export_request.report_type == "reviewer_workload":
        data = await analytics_service.get_reviewer_workload(organization_id, period)
        rows = _reviewer_workload_to_rows(data)
        filename = f"reviewer_workload_{organization_id}_{export_request.start_date.date()}_{export_request.end_date.date()}"
    elif export_request.report_type == "time_to_fill":
        data = await analytics_service.get_time_to_fill(organization_id, period)
        rows = _time_to_fill_to_rows(data)
        filename = f"time_to_fill_{organization_id}_{export_request.start_date.date()}_{export_request.end_date.date()}"
    elif export_request.report_type == "conversion_rates":
        data = await analytics_service.get_conversion_rates(organization_id, period)
        rows = _conversion_rates_to_rows(data)
        filename = f"conversion_rates_{organization_id}_{export_request.start_date.date()}_{export_request.end_date.date()}"
    else:
        raise HTTPException(status_code=400, detail=f"Unknown report type: {export_request.report_type}")
    
    # Log audit event
    await log_data_export(
        actor_id=current_user["id"],
        actor_role=current_user["role"],
        export_type=export_request.report_type,
        resource_id=organization_id,
        organization_id=organization_id,
        record_count=len(rows),
    )
    
    if export_request.format == "csv":
        return _generate_csv_response(rows, filename)
    else:
        return _generate_json_response(data, filename)


def _funnel_to_rows(data: FunnelMetricsResponse) -> List[Dict]:
    """Convert funnel metrics to CSV rows."""
    rows = []
    for stage in data.stages:
        rows.append({
            "stage": stage.stage.value,
            "count": stage.count,
            "avg_time_in_stage_hours": stage.avg_time_in_stage_hours,
            "median_time_in_stage_hours": stage.median_time_in_stage_hours,
            "conversion_rate_from_previous": stage.conversion_rate_from_previous,
            "conversion_rate_from_applied": stage.conversion_rate_from_applied,
            "drop_off_rate": stage.drop_off_rate,
        })
    return rows


def _source_effectiveness_to_rows(data: SourceEffectivenessResponse) -> List[Dict]:
    """Convert source effectiveness to CSV rows."""
    rows = []
    for source in data.sources:
        rows.append({
            "source": source.source,
            "applications_count": source.applications_count,
            "hires_count": source.hires_count,
            "conversion_rate": source.conversion_rate,
            "avg_time_to_fill_days": source.avg_time_to_fill_days,
            "cost_per_hire": source.cost_per_hire,
            "quality_score": source.quality_score,
        })
    return rows


def _reviewer_workload_to_rows(data: ReviewerWorkloadResponse) -> List[Dict]:
    """Convert reviewer workload to CSV rows."""
    rows = []
    for reviewer in data.reviewers:
        rows.append({
            "reviewer_id": reviewer.reviewer_id,
            "reviewer_name": reviewer.reviewer_name,
            "reviewer_role": reviewer.reviewer_role,
            "assigned_applications": reviewer.assigned_applications,
            "completed_evaluations": reviewer.completed_evaluations,
            "pending_evaluations": reviewer.pending_evaluations,
            "avg_evaluation_time_hours": reviewer.avg_evaluation_time_hours,
            "overdue_evaluations": reviewer.overdue_evaluations,
            "decisions": str(reviewer.evaluations_by_decision),
        })
    return rows


def _time_to_fill_to_rows(data: TimeToFillResponse) -> List[Dict]:
    """Convert time to fill to CSV rows."""
    rows = []
    for job in data.jobs:
        rows.append({
            "job_id": job.job_id,
            "job_title": job.job_title,
            "department": job.department,
            "time_to_fill_days": job.time_to_fill_days,
            "source": job.source,
            "hire_date": job.hire_date.isoformat() if job.hire_date else "",
            "stages_breakdown": str(job.stages_breakdown),
        })
    return rows


def _conversion_rates_to_rows(data: ConversionRatesResponse) -> List[Dict]:
    """Convert conversion rates to CSV rows."""
    rows = []
    for conv in data.conversions:
        rows.append({
            "from_stage": conv.from_stage.value,
            "to_stage": conv.to_stage.value,
            "count": conv.count,
            "rate": conv.rate,
            "avg_transition_time_hours": conv.avg_transition_time_hours,
        })
    return rows


def _generate_csv_response(rows: List[Dict], filename: str) -> StreamingResponse:
    """Generate CSV streaming response."""
    if not rows:
        rows = [{}]
    
    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=rows[0].keys())
    writer.writeheader()
    writer.writerows(rows)
    
    output.seek(0)
    
    return StreamingResponse(
        io.BytesIO(output.getvalue().encode()),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}.csv"},
    )


def _generate_json_response(data: Any, filename: str) -> StreamingResponse:
    """Generate JSON streaming response."""
    import json
    json_str = json.dumps(data.model_dump() if hasattr(data, "model_dump") else data, default=str)
    
    return StreamingResponse(
        io.BytesIO(json_str.encode()),
        media_type="application/json",
        headers={"Content-Disposition": f"attachment; filename={filename}.json"},
    )