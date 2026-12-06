"""Background jobs for data retention, maintenance, and resume processing."""

from datetime import datetime, timezone
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger
from apscheduler.triggers.cron import CronTrigger
from app.core.database import db
from app.core.config import settings
from app.services.background_jobs import (
    purge_expired_withdrawals,
    purge_expired_screening_reports,
    process_queued_resumes,
    retry_failed_resumes,
    purge_expired_resumes,
)

_scheduler: AsyncIOScheduler | None = None


async def cleanup_expired_data() -> dict:
    """Run all cleanup tasks. Returns summary of deleted counts."""
    withdrawn_deleted = await purge_expired_withdrawals()
    screening_deleted = await purge_expired_screening_reports()
    expired_resumes_deleted = await purge_expired_resumes()
    
    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "withdrawn_applications_deleted": withdrawn_deleted,
        "screening_reports_deleted": screening_deleted,
        "expired_resumes_deleted": expired_resumes_deleted,
    }


async def process_resume_queue() -> dict:
    """Process queued and failed resumes."""
    processed = await process_queued_resumes()
    retried = await retry_failed_resumes()
    
    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "processed": processed,
        "retried": retried,
    }


def get_scheduler() -> AsyncIOScheduler:
    """Get or create the APScheduler instance."""
    global _scheduler
    if _scheduler is None:
        _scheduler = AsyncIOScheduler(timezone=timezone.utc)
    return _scheduler


def start_scheduler() -> AsyncIOScheduler:
    """Start the background job scheduler."""
    scheduler = get_scheduler()
    
    # Run cleanup every 6 hours
    scheduler.add_job(
        cleanup_expired_data,
        trigger=IntervalTrigger(hours=6),
        id="cleanup_expired_data",
        name="Cleanup expired data",
        replace_existing=True,
        max_instances=1,
        coalesce=True,
    )
    
    # Run daily at 2 AM UTC for additional cleanup
    scheduler.add_job(
        cleanup_expired_data,
        trigger=CronTrigger(hour=2, minute=0, timezone=timezone.utc),
        id="daily_cleanup",
        name="Daily cleanup",
        replace_existing=True,
        max_instances=1,
    )
    
    # Process resume queue every minute
    scheduler.add_job(
        process_resume_queue,
        trigger=IntervalTrigger(minutes=1),
        id="process_resume_queue",
        name="Process resume queue",
        replace_existing=True,
        max_instances=1,
        coalesce=True,
    )
    
    if not scheduler.running:
        scheduler.start()
    
    return scheduler


def stop_scheduler() -> None:
    """Stop the background job scheduler."""
    global _scheduler
    if _scheduler and _scheduler.running:
        _scheduler.shutdown(wait=True)
        _scheduler = None


async def run_manual_purge() -> dict:
    """Manually trigger the purge job. Returns deletion summary."""
    return await cleanup_expired_data()


async def run_manual_resume_processing() -> dict:
    """Manually trigger resume processing. Returns processing summary."""
    return await process_resume_queue()