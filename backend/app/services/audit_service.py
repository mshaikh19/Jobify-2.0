"""Audit logging service for tracking consequential actions."""

import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from bson import ObjectId

from app.core.database import db
from app.schemas.audit import (
    AuditEventCreate,
    AuditEventResponse,
    AuditEventListResponse,
    AuditEventFilter,
    AuditSeverity,
    AuditActionCategory,
)


logger = logging.getLogger("jobify.audit")


class AuditService:
    def __init__(self):
        self.collection = db.audit_events

    async def log_event(self, event: AuditEventCreate) -> AuditEventResponse:
        """Log an audit event."""
        event_dict = event.model_dump()
        event_dict["timestamp"] = datetime.now(timezone.utc)
        
        result = await self.collection.insert_one(event_dict)
        event_dict["_id"] = result.inserted_id
        
        return AuditEventResponse(**event_dict, id=str(result.inserted_id))

    async def log_simple(
        self,
        actor_id: str,
        actor_role: str,
        action: str,
        category: AuditActionCategory,
        severity: AuditSeverity = AuditSeverity.INFO,
        resource_type: Optional[str] = None,
        resource_id: Optional[str] = None,
        organization_id: Optional[str] = None,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None,
        success: bool = True,
        error_message: Optional[str] = None,
    ) -> AuditEventResponse:
        """Convenience method to log a simple audit event."""
        event = AuditEventCreate(
            actor_id=actor_id,
            actor_role=actor_role,
            action=action,
            category=category,
            severity=severity,
            resource_type=resource_type,
            resource_id=resource_id,
            organization_id=organization_id,
            ip_address=ip_address,
            user_agent=user_agent,
            metadata=metadata or {},
            success=success,
            error_message=error_message,
        )
        return await self.log_event(event)

    async def get_events(self, filter_params: AuditEventFilter) -> AuditEventListResponse:
        """Get audit events with filtering and pagination."""
        query = {}
        
        if filter_params.actor_id:
            query["actor_id"] = filter_params.actor_id
        if filter_params.actor_role:
            query["actor_role"] = filter_params.actor_role
        if filter_params.action:
            query["action"] = filter_params.action
        if filter_params.category:
            query["category"] = filter_params.category.value
        if filter_params.severity:
            query["severity"] = filter_params.severity.value
        if filter_params.resource_type:
            query["resource_type"] = filter_params.resource_type
        if filter_params.resource_id:
            query["resource_id"] = filter_params.resource_id
        if filter_params.organization_id:
            query["organization_id"] = filter_params.organization_id
        if filter_params.success is not None:
            query["success"] = filter_params.success
        if filter_params.start_date or filter_params.end_date:
            timestamp_query = {}
            if filter_params.start_date:
                timestamp_query["$gte"] = filter_params.start_date
            if filter_params.end_date:
                timestamp_query["$lte"] = filter_params.end_date
            query["timestamp"] = timestamp_query
        
        total = await self.collection.count_documents(query)
        
        cursor = self.collection.find(query).sort("timestamp", -1).skip(
            (filter_params.page - 1) * filter_params.page_size
        ).limit(filter_params.page_size)
        
        events = []
        async for doc in cursor:
            events.append(AuditEventResponse(**doc, id=str(doc["_id"])))
        
        return AuditEventListResponse(
            events=events,
            total=total,
            page=filter_params.page,
            page_size=filter_params.page_size,
        )

    async def get_event_by_id(self, event_id: str) -> Optional[AuditEventResponse]:
        """Get a single audit event by ID."""
        if not ObjectId.is_valid(event_id):
            return None
        
        doc = await self.collection.find_one({"_id": ObjectId(event_id)})
        if not doc:
            return None
        
        return AuditEventResponse(**doc, id=str(doc["_id"]))

    async def get_events_for_resource(
        self,
        resource_type: str,
        resource_id: str,
        limit: int = 50,
    ) -> List[AuditEventResponse]:
        """Get all audit events for a specific resource."""
        cursor = self.collection.find({
            "resource_type": resource_type,
            "resource_id": resource_id,
        }).sort("timestamp", -1).limit(limit)
        
        events = []
        async for doc in cursor:
            events.append(AuditEventResponse(**doc, id=str(doc["_id"])))
        
        return events

    async def get_actor_activity(
        self,
        actor_id: str,
        limit: int = 100,
    ) -> List[AuditEventResponse]:
        """Get recent activity for an actor."""
        cursor = self.collection.find({"actor_id": actor_id}).sort("timestamp", -1).limit(limit)
        
        events = []
        async for doc in cursor:
            events.append(AuditEventResponse(**doc, id=str(doc["_id"])))
        
        return events


audit_service = AuditService()


# Convenience functions for common audit events
async def log_stage_change(
    actor_id: str,
    actor_role: str,
    application_id: str,
    from_stage: str,
    to_stage: str,
    organization_id: Optional[str] = None,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
    success: bool = True,
    error_message: Optional[str] = None,
):
    """Log an application stage change."""
    return await audit_service.log_simple(
        actor_id=actor_id,
        actor_role=actor_role,
        action="stage_change",
        category=AuditActionCategory.STAGE_CHANGE,
        severity=AuditSeverity.INFO,
        resource_type="application",
        resource_id=application_id,
        organization_id=organization_id,
        ip_address=ip_address,
        user_agent=user_agent,
        metadata={
            "from_stage": from_stage,
            "to_stage": to_stage,
        },
        success=success,
        error_message=error_message,
    )


async def log_evaluation_submit(
    actor_id: str,
    actor_role: str,
    application_id: str,
    evaluation_id: str,
    decision: str,
    score: Optional[int],
    organization_id: Optional[str] = None,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
):
    """Log an evaluation submission."""
    return await audit_service.log_simple(
        actor_id=actor_id,
        actor_role=actor_role,
        action="evaluation_create",
        category=AuditActionCategory.EVALUATION,
        severity=AuditSeverity.INFO,
        resource_type="evaluation",
        resource_id=evaluation_id,
        organization_id=organization_id,
        ip_address=ip_address,
        user_agent=user_agent,
        metadata={
            "application_id": application_id,
            "decision": decision,
            "score": score,
        },
    )


async def log_interview_schedule(
    actor_id: str,
    actor_role: str,
    application_id: str,
    interview_id: str,
    scheduled_at: datetime,
    organization_id: Optional[str] = None,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
):
    """Log an interview scheduling."""
    return await audit_service.log_simple(
        actor_id=actor_id,
        actor_role=actor_role,
        action="interview_schedule",
        category=AuditActionCategory.INTERVIEW,
        severity=AuditSeverity.INFO,
        resource_type="interview",
        resource_id=interview_id,
        organization_id=organization_id,
        ip_address=ip_address,
        user_agent=user_agent,
        metadata={
            "application_id": application_id,
            "scheduled_at": scheduled_at.isoformat(),
        },
    )


async def log_ai_operation(
    actor_id: str,
    actor_role: str,
    action: str,
    resource_type: str,
    resource_id: str,
    organization_id: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
    success: bool = True,
    error_message: Optional[str] = None,
):
    """Log an AI operation."""
    return await audit_service.log_simple(
        actor_id=actor_id,
        actor_role=actor_role,
        action=action,
        category=AuditActionCategory.AI_OPERATION,
        severity=AuditSeverity.INFO if success else AuditSeverity.WARNING,
        resource_type=resource_type,
        resource_id=resource_id,
        organization_id=organization_id,
        ip_address=ip_address,
        user_agent=user_agent,
        metadata=metadata or {},
        success=success,
        error_message=error_message,
    )


async def log_data_export(
    actor_id: str,
    actor_role: str,
    export_type: str,
    resource_id: str,
    organization_id: Optional[str] = None,
    record_count: Optional[int] = None,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
):
    """Log a data export."""
    return await audit_service.log_simple(
        actor_id=actor_id,
        actor_role=actor_role,
        action="data_export",
        category=AuditActionCategory.DATA_EXPORT,
        severity=AuditSeverity.INFO,
        resource_type=export_type,
        resource_id=resource_id,
        organization_id=organization_id,
        ip_address=ip_address,
        user_agent=user_agent,
        metadata={
            "record_count": record_count,
        },
    )


async def log_admin_action(
    actor_id: str,
    action: str,
    resource_type: Optional[str] = None,
    resource_id: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
):
    """Log an admin action."""
    return await audit_service.log_simple(
        actor_id=actor_id,
        actor_role="admin",
        action=action,
        category=AuditActionCategory.ADMIN_ACTION,
        severity=AuditSeverity.INFO,
        resource_type=resource_type,
        resource_id=resource_id,
        ip_address=ip_address,
        user_agent=user_agent,
        metadata=metadata or {},
    )


async def log_security_event(
    actor_id: str,
    actor_role: str,
    action: str,
    severity: AuditSeverity,
    resource_type: Optional[str] = None,
    resource_id: Optional[str] = None,
    organization_id: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
    success: bool = False,
    error_message: Optional[str] = None,
):
    """Log a security event."""
    return await audit_service.log_simple(
        actor_id=actor_id,
        actor_role=actor_role,
        action=action,
        category=AuditActionCategory.SECURITY,
        severity=severity,
        resource_type=resource_type,
        resource_id=resource_id,
        organization_id=organization_id,
        ip_address=ip_address,
        user_agent=user_agent,
        metadata=metadata or {},
        success=success,
        error_message=error_message,
    )