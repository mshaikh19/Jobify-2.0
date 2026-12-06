"""Analytics service for computing hiring metrics."""

import logging
from datetime import datetime, timezone, timedelta
from typing import Any, Dict, List, Optional
from bson import ObjectId
from collections import defaultdict

from app.core.database import db
from app.schemas.analytics import (
    TimeRange,
    FunnelStage,
    MetricPeriod,
    StageMetrics,
    FunnelMetricsResponse,
    SourceEffectivenessMetrics,
    SourceEffectivenessResponse,
    ReviewerWorkloadMetrics,
    ReviewerWorkloadResponse,
    TimeToFillMetrics,
    TimeToFillResponse,
    ConversionRateMetrics,
    ConversionRatesResponse,
    DashboardMetricsResponse,
)

logger = logging.getLogger("jobify.analytics")


class AnalyticsService:
    def __init__(self):
        pass

    def _calculate_date_range(
        self,
        time_range: TimeRange,
        custom_start: Optional[datetime] = None,
        custom_end: Optional[datetime] = None,
    ) -> MetricPeriod:
        """Calculate start and end dates based on time range."""
        now = datetime.now(timezone.utc)
        end_date = custom_end or now
        
        if time_range == TimeRange.LAST_7_DAYS:
            start_date = now - timedelta(days=7)
        elif time_range == TimeRange.LAST_30_DAYS:
            start_date = now - timedelta(days=30)
        elif time_range == TimeRange.LAST_90_DAYS:
            start_date = now - timedelta(days=90)
        elif time_range == TimeRange.LAST_365_DAYS:
            start_date = now - timedelta(days=365)
        elif time_range == TimeRange.THIS_MONTH:
            start_date = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        elif time_range == TimeRange.LAST_MONTH:
            first_this_month = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
            start_date = (first_this_month - timedelta(days=1)).replace(day=1)
            end_date = first_this_month - timedelta(microseconds=1)
        elif time_range == TimeRange.THIS_QUARTER:
            quarter_start_month = ((now.month - 1) // 3) * 3 + 1
            start_date = now.replace(month=quarter_start_month, day=1, hour=0, minute=0, second=0, microsecond=0)
        elif time_range == TimeRange.LAST_QUARTER:
            quarter_start_month = ((now.month - 1) // 3) * 3 + 1
            first_this_quarter = now.replace(month=quarter_start_month, day=1, hour=0, minute=0, second=0, microsecond=0)
            last_quarter_end = first_this_quarter - timedelta(microseconds=1)
            last_quarter_start_month = ((last_quarter_end.month - 1) // 3) * 3 + 1
            start_date = last_quarter_end.replace(month=last_quarter_start_month, day=1, hour=0, minute=0, second=0, microsecond=0)
            end_date = last_quarter_end
        elif time_range == TimeRange.THIS_YEAR:
            start_date = now.replace(month=1, day=1, hour=0, minute=0, second=0, microsecond=0)
        elif time_range == TimeRange.CUSTOM:
            start_date = custom_start or (now - timedelta(days=30))
        else:
            start_date = now - timedelta(days=30)
        
        return MetricPeriod(start_date=start_date, end_date=end_date, range=time_range)

    async def get_organization_id_for_user(self, user_id: str) -> Optional[str]:
        """Get organization ID for a user (employer)."""
        user = await db.users.find_one({"_id": ObjectId(user_id)})
        if user and user.get("role") == "employer":
            return user_id  # For employers, their user_id IS their organization_id
        return None

    async def get_job_ids_for_organization(self, organization_id: str) -> List[str]:
        """Get all job IDs for an organization."""
        cursor = db.jobs.find({"employer_id": organization_id}, {"_id": 1})
        job_ids = []
        async for job in cursor:
            job_ids.append(str(job["_id"]))
        return job_ids

    async def get_application_ids_for_jobs(self, job_ids: List[str]) -> List[str]:
        """Get all application IDs for given job IDs."""
        cursor = db.applications.find({"job_id": {"$in": job_ids}}, {"_id": 1})
        app_ids = []
        async for app in cursor:
            app_ids.append(str(app["_id"]))
        return app_ids

    async def get_funnel_metrics(
        self,
        organization_id: str,
        period: MetricPeriod,
    ) -> FunnelMetricsResponse:
        """Calculate funnel metrics for an organization."""
        job_ids = await self.get_job_ids_for_organization(organization_id)
        if not job_ids:
            return FunnelMetricsResponse(
                organization_id=organization_id,
                period=period,
                total_applications=0,
                stages=[],
                overall_conversion_rate=0.0,
                generated_at=datetime.now(timezone.utc),
            )
        
        app_ids = await self.get_application_ids_for_jobs(job_ids)
        if not app_ids:
            return FunnelMetricsResponse(
                organization_id=organization_id,
                period=period,
                total_applications=0,
                stages=[],
                overall_conversion_rate=0.0,
                generated_at=datetime.now(timezone.utc),
            )
        
        # Get all applications for these jobs
        cursor = db.applications.find({"job_id": {"$in": job_ids}})
        
        # Stage counts
        stage_counts = {stage.value: 0 for stage in FunnelStage}
        stage_times = {stage.value: [] for stage in FunnelStage}
        total_applications = 0
        
        async for app in cursor:
            total_applications += 1
            status = app.get("status", "applied")
            if status in stage_counts:
                stage_counts[status] += 1
            
            # Calculate time in stage
            applied_at = app.get("applied_at")
            if applied_at:
                if isinstance(applied_at, str):
                    try:
                        applied_at = datetime.fromisoformat(applied_at.replace("Z", "+00:00"))
                    except ValueError:
                        applied_at = None
                
                if applied_at and applied_at.tzinfo is None:
                    applied_at = applied_at.replace(tzinfo=timezone.utc)
                
                if applied_at:
                    # Find when status changed
                    status_history = app.get("status_history", [])
                    stage_start = applied_at
                    
                    for event in status_history:
                        event_at = event.get("at")
                        if isinstance(event_at, str):
                            try:
                                event_at = datetime.fromisoformat(event_at.replace("Z", "+00:00"))
                            except ValueError:
                                event_at = None
                        
                        if event_at and event_at.tzinfo is None:
                            event_at = event_at.replace(tzinfo=timezone.utc)
                        
                        if event_at and event.get("status") == status:
                            if event_at > stage_start:
                                hours_in_stage = (event_at - stage_start).total_seconds() / 3600
                                if hours_in_stage >= 0:
                                    stage_times[status].append(hours_in_stage)
                            break
                        elif event_at and event_at > stage_start:
                            stage_start = event_at
        
        # Build stage metrics
        stages_list = []
        prev_count = total_applications
        
        for i, stage in enumerate(FunnelStage):
            count = stage_counts.get(stage.value, 0)
            times = stage_times.get(stage.value, [])
            
            avg_time = sum(times) / len(times) if times else None
            median_time = sorted(times)[len(times) // 2] if times else None
            
            conversion_from_previous = (count / prev_count * 100) if prev_count > 0 else 0
            conversion_from_applied = (count / total_applications * 100) if total_applications > 0 else 0
            drop_off = 100 - conversion_from_previous if i > 0 else 0
            
            stages_list.append(StageMetrics(
                stage=stage,
                count=count,
                avg_time_in_stage_hours=round(avg_time, 2) if avg_time else None,
                median_time_in_stage_hours=round(median_time, 2) if median_time else None,
                conversion_rate_from_previous=round(conversion_from_previous, 2),
                conversion_rate_from_applied=round(conversion_from_applied, 2),
                drop_off_rate=round(drop_off, 2),
            ))
            
            prev_count = count
        
        # Calculate time to fill (accepted applications)
        accepted_apps = [a for a in app_ids if stage_counts.get("accepted", 0) > 0]
        time_to_fill_days = []
        
        for app_id in accepted_apps:
            app = await db.applications.find_one({"_id": ObjectId(app_id)})
            if app:
                applied_at = app.get("applied_at")
                accepted_at = None
                for event in app.get("status_history", []):
                    if event.get("status") == "accepted":
                        accepted_at = event.get("at")
                        break
                
                if applied_at and accepted_at:
                    if isinstance(applied_at, str):
                        applied_at = datetime.fromisoformat(applied_at.replace("Z", "+00:00"))
                    if isinstance(accepted_at, str):
                        accepted_at = datetime.fromisoformat(accepted_at.replace("Z", "+00:00"))
                    
                    if applied_at.tzinfo is None:
                        applied_at = applied_at.replace(tzinfo=timezone.utc)
                    if accepted_at.tzinfo is None:
                        accepted_at = accepted_at.replace(tzinfo=timezone.utc)
                    
                    days = (accepted_at - applied_at).total_seconds() / 86400
                    if days >= 0:
                        time_to_fill_days.append(days)
        
        avg_ttf = sum(time_to_fill_days) / len(time_to_fill_days) if time_to_fill_days else None
        median_ttf = sorted(time_to_fill_days)[len(time_to_fill_days) // 2] if time_to_fill_days else None
        
        overall_conversion = (stage_counts.get("accepted", 0) / total_applications * 100) if total_applications > 0 else 0
        
        return FunnelMetricsResponse(
            organization_id=organization_id,
            period=period,
            total_applications=total_applications,
            stages=stages_list,
            overall_conversion_rate=round(overall_conversion, 2),
            avg_time_to_fill_days=round(avg_ttf, 2) if avg_ttf else None,
            median_time_to_fill_days=round(median_ttf, 2) if median_ttf else None,
            generated_at=datetime.now(timezone.utc),
        )

    async def get_source_effectiveness(
        self,
        organization_id: str,
        period: MetricPeriod,
    ) -> SourceEffectivenessResponse:
        """Calculate source effectiveness metrics."""
        job_ids = await self.get_job_ids_for_organization(organization_id)
        if not job_ids:
            return SourceEffectivenessResponse(
                organization_id=organization_id,
                period=period,
                sources=[],
                total_applications=0,
                total_hires=0,
                generated_at=datetime.now(timezone.utc),
            )
        
        # Get applications with source info
        pipeline = [
            {"$match": {"job_id": {"$in": job_ids}}},
            {"$group": {
                "_id": "$source",
                "count": {"$sum": 1},
                "hires": {"$sum": {"$cond": [{"$eq": ["$status", "accepted"]}, 1, 0]}},
            }},
        ]
        
        cursor = db.applications.aggregate(pipeline)
        
        sources = []
        total_apps = 0
        total_hires = 0
        
        async for doc in cursor:
            source = doc["_id"] or "unknown"
            count = doc["count"]
            hires = doc["hires"]
            
            conversion = (hires / count * 100) if count > 0 else 0
            
            sources.append(SourceEffectivenessMetrics(
                source=source,
                applications_count=count,
                hires_count=hires,
                conversion_rate=round(conversion, 2),
            ))
            
            total_apps += count
            total_hires += hires
        
        # Sort by conversion rate descending
        sources.sort(key=lambda x: x.conversion_rate, reverse=True)
        
        return SourceEffectivenessResponse(
            organization_id=organization_id,
            period=period,
            sources=sources,
            total_applications=total_apps,
            total_hires=total_hires,
            generated_at=datetime.now(timezone.utc),
        )

    async def get_reviewer_workload(
        self,
        organization_id: str,
        period: MetricPeriod,
    ) -> ReviewerWorkloadResponse:
        """Calculate reviewer workload metrics."""
        job_ids = await self.get_job_ids_for_organization(organization_id)
        if not job_ids:
            return ReviewerWorkloadResponse(
                organization_id=organization_id,
                period=period,
                reviewers=[],
                total_reviewers=0,
                total_pending=0,
                avg_workload=0.0,
                generated_at=datetime.now(timezone.utc),
            )
        
        # Get applications with reviewers
        cursor = db.applications.find({"job_id": {"$in": job_ids}})
        
        reviewer_stats = defaultdict(lambda: {
            "name": "",
            "role": "reviewer",
            "assigned": 0,
            "completed": 0,
            "pending": 0,
            "evaluation_times": [],
            "decisions": defaultdict(int),
            "overdue": 0,
        })
        
        async for app in cursor:
            reviewers = app.get("reviewers", [])
            for reviewer in reviewers:
                rid = reviewer.get("user_id")
                if not rid:
                    continue
                
                stats = reviewer_stats[rid]
                stats["name"] = reviewer.get("name", "Unknown")
                stats["role"] = reviewer.get("role_label", "reviewer")
                stats["assigned"] += 1
                
                # Check evaluations
                evaluations = app.get("feedback", [])
                for eval in evaluations:
                    if eval.get("reviewer_id") == rid:
                        stats["completed"] += 1
                        stats["decisions"][eval.get("decision", "unknown")] += 1
                        if eval.get("created_at"):
                            # Could calculate evaluation time here
                            pass
                
                # Pending = assigned - completed
                stats["pending"] = stats["assigned"] - stats["completed"]
        
        reviewers_list = []
        for rid, stats in reviewer_stats.items():
            reviewers_list.append(ReviewerWorkloadMetrics(
                reviewer_id=rid,
                reviewer_name=stats["name"],
                reviewer_role=stats["role"],
                assigned_applications=stats["assigned"],
                completed_evaluations=stats["completed"],
                pending_evaluations=stats["pending"],
                evaluations_by_decision=dict(stats["decisions"]),
            ))
        
        total_reviewers = len(reviewers_list)
        total_pending = sum(r.pending_evaluations for r in reviewers_list)
        avg_workload = sum(r.assigned_applications for r in reviewers_list) / total_reviewers if total_reviewers > 0 else 0
        
        return ReviewerWorkloadResponse(
            organization_id=organization_id,
            period=period,
            reviewers=reviewers_list,
            total_reviewers=total_reviewers,
            total_pending=total_pending,
            avg_workload=round(avg_workload, 2),
            generated_at=datetime.now(timezone.utc),
        )

    async def get_time_to_fill(
        self,
        organization_id: str,
        period: MetricPeriod,
    ) -> TimeToFillResponse:
        """Calculate time-to-fill metrics."""
        job_ids = await self.get_job_ids_for_organization(organization_id)
        if not job_ids:
            return TimeToFillResponse(
                organization_id=organization_id,
                period=period,
                jobs=[],
                avg_time_to_fill_days=0,
                median_time_to_fill_days=0,
                min_time_to_fill_days=0,
                max_time_to_fill_days=0,
                generated_at=datetime.now(timezone.utc),
            )
        
        # Get hired applications
        cursor = db.applications.find({
            "job_id": {"$in": job_ids},
            "status": "accepted",
        })
        
        jobs_data = []
        ttf_days = []
        
        async for app in cursor:
            job = await db.jobs.find_one({"_id": ObjectId(app["job_id"])})
            if not job:
                continue
            
            applied_at = app.get("applied_at")
            accepted_at = None
            
            for event in app.get("status_history", []):
                if event.get("status") == "accepted":
                    accepted_at = event.get("at")
                    break
            
            if applied_at and accepted_at:
                if isinstance(applied_at, str):
                    applied_at = datetime.fromisoformat(applied_at.replace("Z", "+00:00"))
                if isinstance(accepted_at, str):
                    accepted_at = datetime.fromisoformat(accepted_at.replace("Z", "+00:00"))
                
                if applied_at.tzinfo is None:
                    applied_at = applied_at.replace(tzinfo=timezone.utc)
                if accepted_at.tzinfo is None:
                    accepted_at = accepted_at.replace(tzinfo=timezone.utc)
                
                days = (accepted_at - applied_at).total_seconds() / 86400
                
                if days >= 0:
                    ttf_days.append(days)
                    
                    # Calculate stage breakdown
                    stage_breakdown = {}
                    prev_time = applied_at
                    for event in app.get("status_history", []):
                        event_at = event.get("at")
                        if isinstance(event_at, str):
                            event_at = datetime.fromisoformat(event_at.replace("Z", "+00:00"))
                        if event_at.tzinfo is None:
                            event_at = event_at.replace(tzinfo=timezone.utc)
                        
                        if event_at > prev_time:
                            stage_hours = (event_at - prev_time).total_seconds() / 3600
                            stage_breakdown[event.get("status", "unknown")] = round(stage_hours / 24, 2)
                            prev_time = event_at
                    
                    jobs_data.append(TimeToFillMetrics(
                        job_id=str(job["_id"]),
                        job_title=job.get("title", "Unknown"),
                        department=job.get("department"),
                        time_to_fill_days=round(days, 2),
                        stages_breakdown=stage_breakdown,
                        source=app.get("source"),
                        hire_date=accepted_at,
                    ))
        
        if not ttf_days:
            return TimeToFillResponse(
                organization_id=organization_id,
                period=period,
                jobs=jobs_data,
                avg_time_to_fill_days=0,
                median_time_to_fill_days=0,
                min_time_to_fill_days=0,
                max_time_to_fill_days=0,
                generated_at=datetime.now(timezone.utc),
            )
        
        ttf_days.sort()
        avg_ttf = sum(ttf_days) / len(ttf_days)
        median_ttf = ttf_days[len(ttf_days) // 2]
        min_ttf = ttf_days[0]
        max_ttf = ttf_days[-1]
        
        return TimeToFillResponse(
            organization_id=organization_id,
            period=period,
            jobs=jobs_data,
            avg_time_to_fill_days=round(avg_ttf, 2),
            median_time_to_fill_days=round(median_ttf, 2),
            min_time_to_fill_days=round(min_ttf, 2),
            max_time_to_fill_days=round(max_ttf, 2),
            generated_at=datetime.now(timezone.utc),
        )

    async def get_conversion_rates(
        self,
        organization_id: str,
        period: MetricPeriod,
    ) -> ConversionRatesResponse:
        """Calculate conversion rates between stages."""
        funnel = await self.get_funnel_metrics(organization_id, period)
        
        conversions = []
        stages = [s.stage for s in funnel.stages]
        
        for i in range(len(stages) - 1):
            from_stage = stages[i]
            to_stage = stages[i + 1]
            
            from_count = next((s.count for s in funnel.stages if s.stage == from_stage), 0)
            to_count = next((s.count for s in funnel.stages if s.stage == to_stage), 0)
            
            rate = (to_count / from_count * 100) if from_count > 0 else 0
            
            # Calculate avg transition time
            transition_times = []
            # This would require more detailed analysis
            avg_transition = None
            
            conversions.append(ConversionRateMetrics(
                from_stage=from_stage,
                to_stage=to_stage,
                count=to_count,
                rate=round(rate, 2),
                avg_transition_time_hours=avg_transition,
            ))
        
        overall_rate = funnel.overall_conversion_rate
        
        return ConversionRatesResponse(
            organization_id=organization_id,
            period=period,
            conversions=conversions,
            overall_applied_to_hire_rate=overall_rate,
            generated_at=datetime.now(timezone.utc),
        )

    async def get_dashboard_metrics(
        self,
        organization_id: str,
        period: MetricPeriod,
    ) -> DashboardMetricsResponse:
        """Get dashboard summary metrics."""
        job_ids = await self.get_job_ids_for_organization(organization_id)
        
        open_positions = await db.jobs.count_documents({
            "employer_id": organization_id,
            "status": {"$in": ["published", "active"]},
        })
        
        total_applications = 0
        applications_this_period = 0
        interviews_scheduled = 0
        offers_pending = 0
        hires_this_period = 0
        stage_distribution = defaultdict(int)
        source_counts = defaultdict(int)
        
        if job_ids:
            # Total applications
            total_applications = await db.applications.count_documents({"job_id": {"$in": job_ids}})
            
            # Applications this period
            pipeline = [
                {"$match": {
                    "job_id": {"$in": job_ids},
                    "applied_at": {"$gte": period.start_date, "$lte": period.end_date},
                }},
                {"$count": "total"},
            ]
            cursor = db.applications.aggregate(pipeline)
            async for doc in cursor:
                applications_this_period = doc["total"]
            
            # Stage distribution
            cursor = db.applications.find({"job_id": {"$in": job_ids}})
            async for app in cursor:
                stage_distribution[app.get("status", "unknown")] += 1
                if app.get("source"):
                    source_counts[app["source"]] += 1
            
            # Interviews scheduled
            interviews_scheduled = await db.applications.count_documents({
                "job_id": {"$in": job_ids},
                "interviews.status": "scheduled",
            })
            
            # Offers pending (accepted but not started?)
            offers_pending = await db.applications.count_documents({
                "job_id": {"$in": job_ids},
                "status": "accepted",
            })
            
            # Hires this period (accepted in period)
            pipeline = [
                {"$match": {
                    "job_id": {"$in": job_ids},
                    "status": "accepted",
                }},
                {"$unwind": "$status_history"},
                {"$match": {
                    "status_history.status": "accepted",
                    "status_history.at": {"$gte": period.start_date, "$lte": period.end_date},
                }},
                {"$count": "total"},
            ]
            cursor = db.applications.aggregate(pipeline)
            async for doc in cursor:
                hires_this_period = doc["total"]
        
        # Top sources
        top_sources = sorted(
            [{"source": k, "count": v} for k, v in source_counts.items()],
            key=lambda x: x["count"],
            reverse=True,
        )[:5]
        
        # Avg time to fill
        ttf_response = await self.get_time_to_fill(organization_id, period)
        avg_ttf = ttf_response.avg_time_to_fill_days
        
        # Reviewer workload summary
        workload = await self.get_reviewer_workload(organization_id, period)
        reviewer_summary = {
            "total_reviewers": workload.total_reviewers,
            "total_pending": workload.total_pending,
            "avg_workload": workload.avg_workload,
        }
        
        return DashboardMetricsResponse(
            organization_id=organization_id,
            period=period,
            open_positions=open_positions,
            total_applications=total_applications,
            applications_this_period=applications_this_period,
            interviews_scheduled=interviews_scheduled,
            offers_pending=offers_pending,
            hires_this_period=hires_this_period,
            avg_time_to_fill_days=avg_ttf,
            top_sources=top_sources,
            stage_distribution=dict(stage_distribution),
            reviewer_workload_summary=reviewer_summary,
            generated_at=datetime.now(timezone.utc),
        )


analytics_service = AnalyticsService()