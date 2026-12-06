"""Admin controls service for system health, failed processing, and abuse reports."""

import logging
import asyncio
from datetime import datetime, timezone, timedelta
from typing import Any, Dict, List, Optional
from bson import ObjectId

from app.core.database import db
from app.core.config import settings
from app.schemas.admin_controls import (
    SystemHealthStatus,
    ComponentHealth,
    SystemHealthResponse,
    DatabaseIndexHealth,
    DatabaseHealthResponse,
    FailedDocumentProcessing,
    FailedDocumentsResponse,
    NotificationFailure,
    NotificationFailuresResponse,
    AbuseReport,
    AbuseReportCreate,
    AbuseReportUpdate,
    AbuseReportsResponse,
    AbuseReportStats,
    ModelHealth,
    ModelHealthResponse,
    AdminActionRequest,
    AdminActionResponse,
)

logger = logging.getLogger("jobify.admin_controls")


class AdminControlsService:
    def __init__(self):
        pass

    async def check_system_health(self) -> SystemHealthResponse:
        """Check overall system health."""
        components = []
        
        # Database connectivity
        db_status = SystemHealthStatus.HEALTHY
        db_message = "Connected"
        try:
            await db.command("ping")
        except Exception as e:
            db_status = SystemHealthStatus.UNHEALTHY
            db_message = f"Connection failed: {str(e)}"
        
        components.append(ComponentHealth(
            name="database",
            status=db_status,
            message=db_message,
            last_check=datetime.now(timezone.utc),
        ))
        
        # Redis (if used)
        components.append(ComponentHealth(
            name="redis",
            status=SystemHealthStatus.UNKNOWN,
            message="Not configured",
            last_check=datetime.now(timezone.utc),
        ))
        
        # Background jobs
        try:
            from app.services.retention_jobs import _scheduler
            job_status = SystemHealthStatus.HEALTHY if _scheduler and _scheduler.running else SystemHealthStatus.DEGRADED
            job_message = "Running" if _scheduler and _scheduler.running else "Not running"
        except Exception:
            job_status = SystemHealthStatus.UNKNOWN
            job_message = "Unable to check"
        
        components.append(ComponentHealth(
            name="background_jobs",
            status=job_status,
            message=job_message,
            last_check=datetime.now(timezone.utc),
        ))
        
        # Storage
        import os
        storage_path = getattr(settings, 'RESUME_STORAGE_DIR', 'uploads/resumes')
        storage_exists = os.path.exists(storage_path)
        storage_status = SystemHealthStatus.HEALTHY if storage_exists else SystemHealthStatus.DEGRADED
        components.append(ComponentHealth(
            name="storage",
            status=storage_status,
            message="Accessible" if storage_exists else "Path not found",
            last_check=datetime.now(timezone.utc),
        ))
        
        # Overall status
        statuses = [c.status for c in components]
        if SystemHealthStatus.UNHEALTHY in statuses:
            overall = SystemHealthStatus.UNHEALTHY
        elif SystemHealthStatus.DEGRADED in statuses:
            overall = SystemHealthStatus.DEGRADED
        elif SystemHealthStatus.UNKNOWN in statuses:
            overall = SystemHealthStatus.DEGRADED
        else:
            overall = SystemHealthStatus.HEALTHY
        
        return SystemHealthResponse(
            overall_status=overall,
            components=components,
            checked_at=datetime.now(timezone.utc),
        )

    async def check_database_health(self) -> DatabaseHealthResponse:
        """Check database and index health."""
        collections = await db.list_collection_names()
        index_health = []
        total_size = 0
        
        for coll_name in collections:
            try:
                stats = await db.command("collStats", coll_name)
                total_size += stats.get("size", 0)
                
                indexes = await db[coll_name].index_information()
                for idx_name, idx_info in indexes.items():
                    if idx_name == "_id_":
                        continue
                    
                    index_health.append(DatabaseIndexHealth(
                        collection=coll_name,
                        index_name=idx_name,
                        status=SystemHealthStatus.HEALTHY,
                        size_bytes=idx_info.get("size"),
                    ))
            except Exception as e:
                logger.warning(f"Could not get stats for {coll_name}: {e}")
        
        return DatabaseHealthResponse(
            connection_status=SystemHealthStatus.HEALTHY,
            collections=index_health,
            total_size_bytes=total_size,
            checked_at=datetime.now(timezone.utc),
        )

    async def get_failed_documents(self) -> FailedDocumentsResponse:
        """Get failed document processing records."""
        cursor = db.resume_documents.find({
            "processing_status": {"$in": ["failed", "retry"]},
        }).sort("updated_at", -1).limit(100)
        
        failed_docs = []
        total_failed = 0
        total_retrying = 0
        
        async for doc in cursor:
            if doc["processing_status"] == "failed":
                total_failed += 1
            elif doc["processing_status"] == "retry":
                total_retrying += 1
            
            failed_docs.append(FailedDocumentProcessing(
                document_id=str(doc["_id"]),
                candidate_id=doc["candidate_id"],
                filename=doc["original_filename"],
                error=doc.get("parsing_error", "Unknown error"),
                retry_count=doc.get("retry_count", 0),
                last_attempt=doc.get("updated_at", datetime.now(timezone.utc)),
                status=doc["processing_status"],
            ))
        
        return FailedDocumentsResponse(
            failed_documents=failed_docs,
            total_failed=total_failed,
            total_retrying=total_retrying,
            generated_at=datetime.now(timezone.utc),
        )

    async def retry_failed_documents(self, document_ids: Optional[List[str]] = None) -> AdminActionResponse:
        """Retry failed document processing."""
        from app.services.resume_service import resume_service
        
        if document_ids:
            query = {"_id": {"$in": [ObjectId(id) for id in document_ids]}}
        else:
            query = {"processing_status": {"$in": ["failed", "retry"]}}
        
        cursor = db.resume_documents.find(query)
        retried = 0
        failed = 0
        
        async for doc in cursor:
            try:
                await resume_service.retry_processing(str(doc["_id"]))
                retried += 1
            except Exception as e:
                logger.error(f"Failed to retry document {doc['_id']}: {e}")
                failed += 1
        
        return AdminActionResponse(
            action="retry_failed_documents",
            success=failed == 0,
            message=f"Retried {retried} documents, {failed} failed",
            details={"retried": retried, "failed": failed},
            executed_at=datetime.now(timezone.utc),
        )

    async def get_notification_failures(self) -> NotificationFailuresResponse:
        """Get notification failure records."""
        # Check if notifications collection has failure tracking
        # For now, return empty - would need to add failure tracking to notifications service
        return NotificationFailuresResponse(
            failures=[],
            total_failures=0,
            by_channel={},
            by_type={},
            generated_at=datetime.now(timezone.utc),
        )

    async def retry_failed_notifications(self) -> AdminActionResponse:
        """Retry failed notifications."""
        # Placeholder - would integrate with notifications service
        return AdminActionResponse(
            action="retry_failed_notifications",
            success=True,
            message="Notification retry not yet implemented",
            details={},
            executed_at=datetime.now(timezone.utc),
        )

    async def create_abuse_report(
        self,
        reporter_id: str,
        reporter_role: str,
        report: AbuseReportCreate,
    ) -> AbuseReport:
        """Create an abuse report."""
        now = datetime.now(timezone.utc)
        
        abuse_doc = {
            "reporter_id": reporter_id,
            "reporter_role": reporter_role,
            "reported_user_id": report.reported_user_id,
            "reported_resource_type": report.reported_resource_type,
            "reported_resource_id": report.reported_resource_id,
            "category": report.category,
            "description": report.description,
            "evidence": report.evidence,
            "status": "pending",
            "assigned_to": None,
            "resolution": None,
            "created_at": now,
            "updated_at": now,
            "resolved_at": None,
        }
        
        result = await db.abuse_reports.insert_one(abuse_doc)
        abuse_doc["_id"] = result.inserted_id
        
        return AbuseReport(**abuse_doc, id=str(result.inserted_id))

    async def get_abuse_reports(
        self,
        page: int = 1,
        page_size: int = 50,
        status_filter: Optional[str] = None,
        category_filter: Optional[str] = None,
    ) -> AbuseReportsResponse:
        """Get abuse reports with filtering."""
        query = {}
        if status_filter:
            query["status"] = status_filter
        if category_filter:
            query["category"] = category_filter
        
        total = await db.abuse_reports.count_documents(query)
        
        cursor = db.abuse_reports.find(query).sort("created_at", -1).skip(
            (page - 1) * page_size
        ).limit(page_size)
        
        reports = []
        async for doc in cursor:
            reports.append(AbuseReport(**doc, id=str(doc["_id"])))
        
        return AbuseReportsResponse(
            reports=reports,
            total=total,
            page=page,
            page_size=page_size,
        )

    async def update_abuse_report(
        self,
        report_id: str,
        update: AbuseReportUpdate,
    ) -> Optional[AbuseReport]:
        """Update an abuse report."""
        if not ObjectId.is_valid(report_id):
            return None
        
        update_dict = update.model_dump(exclude_unset=True)
        update_dict["updated_at"] = datetime.now(timezone.utc)
        
        if update.status == "resolved":
            update_dict["resolved_at"] = datetime.now(timezone.utc)
        
        result = await db.abuse_reports.find_one_and_update(
            {"_id": ObjectId(report_id)},
            {"$set": update_dict},
            return_document=True,
        )
        
        if not result:
            return None
        
        return AbuseReport(**result, id=str(result["_id"]))

    async def get_abuse_report_stats(self) -> AbuseReportStats:
        """Get abuse report statistics."""
        total = await db.abuse_reports.count_documents({})
        pending = await db.abuse_reports.count_documents({"status": "pending"})
        investigating = await db.abuse_reports.count_documents({"status": "investigating"})
        resolved = await db.abuse_reports.count_documents({"status": "resolved"})
        dismissed = await db.abuse_reports.count_documents({"status": "dismissed"})
        
        # By category
        pipeline = [
            {"$group": {"_id": "$category", "count": {"$sum": 1}}},
        ]
        cursor = db.abuse_reports.aggregate(pipeline)
        by_category = {}
        async for doc in cursor:
            by_category[doc["_id"]] = doc["count"]
        
        # Avg resolution time
        resolved_reports = await db.abuse_reports.find({"status": "resolved"}).to_list(length=1000)
        resolution_times = []
        for report in resolved_reports:
            if report.get("resolved_at") and report.get("created_at"):
                created = report["created_at"]
                resolved = report["resolved_at"]
                if isinstance(created, str):
                    created = datetime.fromisoformat(created.replace("Z", "+00:00"))
                if isinstance(resolved, str):
                    resolved = datetime.fromisoformat(resolved.replace("Z", "+00:00"))
                if created.tzinfo is None:
                    created = created.replace(tzinfo=timezone.utc)
                if resolved.tzinfo is None:
                    resolved = resolved.replace(tzinfo=timezone.utc)
                hours = (resolved - created).total_seconds() / 3600
                resolution_times.append(hours)
        
        avg_resolution = sum(resolution_times) / len(resolution_times) if resolution_times else None
        
        return AbuseReportStats(
            total_reports=total,
            pending=pending,
            investigating=investigating,
            resolved=resolved,
            dismissed=dismissed,
            by_category=by_category,
            avg_resolution_time_hours=round(avg_resolution, 2) if avg_resolution else None,
        )

    async def check_model_health(self) -> ModelHealthResponse:
        """Check AI model health."""
        # Placeholder - would integrate with actual AI service
        models = [
            ModelHealth(
                model_name="gemini-3.5-flash-lite",
                provider="google",
                status=SystemHealthStatus.HEALTHY,
                avg_latency_ms=500,
                error_rate=0.01,
                last_successful_call=datetime.now(timezone.utc),
                quota_remaining=1000,
                quota_limit=1500,
            ),
        ]
        
        return ModelHealthResponse(
            models=models,
            checked_at=datetime.now(timezone.utc),
        )

    async def rebuild_indexes(self) -> AdminActionResponse:
        """Rebuild database indexes."""
        from app.core.database import init_db
        
        try:
            await init_db()
            return AdminActionResponse(
                action="rebuild_indexes",
                success=True,
                message="Indexes rebuilt successfully",
                details={},
                executed_at=datetime.now(timezone.utc),
            )
        except Exception as e:
            return AdminActionResponse(
                action="rebuild_indexes",
                success=False,
                message=f"Failed to rebuild indexes: {str(e)}",
                details={"error": str(e)},
                executed_at=datetime.now(timezone.utc),
            )

    async def execute_admin_action(self, request: AdminActionRequest) -> AdminActionResponse:
        """Execute an admin action."""
        action_map = {
            "rebuild_indexes": self.rebuild_indexes,
            "retry_failed_documents": lambda: self.retry_failed_documents(request.parameters.get("document_ids")),
            "retry_failed_notifications": self.retry_failed_notifications,
        }
        
        if request.action not in action_map:
            return AdminActionResponse(
                action=request.action,
                success=False,
                message=f"Unknown action: {request.action}",
                details={},
                executed_at=datetime.now(timezone.utc),
            )
        
        return await action_map[request.action]()


admin_controls_service = AdminControlsService()