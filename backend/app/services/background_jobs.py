"""Background jobs for data retention, maintenance, and resume processing."""

import asyncio
import logging
from datetime import datetime, timezone
from pathlib import Path
from bson import ObjectId
from app.core.database import db
from app.core.config import settings
from app.services.resume_service import resume_service

logger = logging.getLogger("jobify.background_jobs")

# Job intervals (in seconds)
PURGE_INTERVAL_SECONDS = 6 * 60 * 60  # Every 6 hours
DAILY_PURGE_HOUR = 2  # 2 AM UTC
RESUME_PROCESSING_INTERVAL = 60  # Every minute
RESUME_RETENTION_INTERVAL = 24 * 60 * 60  # Daily


async def purge_expired_withdrawals() -> int:
    """Delete withdrawn applications whose retention period has ended."""
    now = datetime.now(timezone.utc)
    result = await db.applications.delete_many(
        {"status": "withdrawn", "retention_until": {"$lte": now}}
    )
    return result.deleted_count


async def purge_expired_screening_reports() -> int:
    """Delete screening reports whose retention period has ended."""
    now = datetime.now(timezone.utc)
    result = await db.screening_reports.delete_many(
        {"retention_until": {"$lte": now}}
    )
    return result.deleted_count


async def process_queued_resumes() -> int:
    """Process resumes that are queued for processing."""
    processed = 0
    try:
        cursor = db.resume_documents.find({
            "processing_status": "queued",
            "is_deleted": False,
        }).limit(10)
        
        async for doc in cursor:
            try:
                await resume_service.process_resume(str(doc["_id"]))
                processed += 1
            except Exception as e:
                logger.error(f"Failed to process resume {doc['_id']}: {e}")
    except Exception as e:
        logger.error(f"Error in process_queued_resumes: {e}")
    
    return processed


async def retry_failed_resumes() -> int:
    """Retry processing failed resumes that haven't exceeded max retries."""
    retried = 0
    try:
        cursor = db.resume_documents.find({
            "processing_status": "retry",
            "is_deleted": False,
            "retry_count": {"$lt": settings.RESUME_MAX_RETRY_COUNT},
        }).limit(5)
        
        async for doc in cursor:
            try:
                await resume_service.retry_processing(str(doc["_id"]))
                retried += 1
            except Exception as e:
                logger.error(f"Failed to retry resume {doc['_id']}: {e}")
    except Exception as e:
        logger.error(f"Error in retry_failed_resumes: {e}")
    
    return retried


async def purge_expired_resumes() -> int:
    """Delete resumes whose retention period has ended."""
    now = datetime.now(timezone.utc)
    result = await db.resume_documents.delete_many({
        "is_deleted": True,
        "deleted_at": {"$lte": now - settings.BACKUP_RETENTION_DAYS * 24 * 60 * 60},
    })
    
    expired_count = 0
    cursor = db.resume_documents.find({
        "is_deleted": False,
        "deletion_scheduled_at": {"$lte": now},
    })
    
    async for doc in cursor:
        try:
            file_path = Path(settings.RESUME_STORAGE_DIR) / doc["storage_key"]
            if file_path.exists():
                file_path.unlink()
            
            await db.resume_documents.update_one(
                {"_id": doc["_id"]},
                {"$set": {
                    "is_deleted": True,
                    "deleted_at": now,
                    "deletion_reason": "retention_expired",
                }}
            )
            expired_count += 1
        except Exception as e:
            logger.error(f"Failed to delete expired resume {doc['_id']}: {e}")
    
    return expired_count + result.deleted_count


async def run_purge_jobs():
    """Run all purge jobs."""
    try:
        withdrawn_deleted = await purge_expired_withdrawals()
        screening_deleted = await purge_expired_screening_reports()
        resumes_deleted = await purge_expired_resumes()
        return {
            "withdrawn_deleted": withdrawn_deleted,
            "screening_reports_deleted": screening_deleted,
            "expired_resumes_deleted": resumes_deleted,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    except Exception as e:
        logger.error(f"Purge job error: {e}")
        return {"error": str(e)}


async def run_resume_processing_jobs():
    """Run resume processing jobs."""
    try:
        processed = await process_queued_resumes()
        retried = await retry_failed_resumes()
        return {
            "processed": processed,
            "retried": retried,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    except Exception as e:
        logger.error(f"Resume processing job error: {e}")
        return {"error": str(e)}


async def background_purge_scheduler():
    """Background scheduler for purge jobs."""
    while True:
        try:
            await asyncio.sleep(PURGE_INTERVAL_SECONDS)
            result = await run_purge_jobs()
            logger.info(f"Purge job completed: {result}")
        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.error(f"Purge scheduler error: {e}")
            await asyncio.sleep(60)


async def daily_purge_scheduler():
    """Daily scheduler that runs at 2 AM UTC."""
    while True:
        try:
            now = datetime.now(timezone.utc)
            next_run = now.replace(hour=DAILY_PURGE_HOUR, minute=0, second=0, microsecond=0)
            if next_run <= now:
                next_run = next_run.replace(day=next_run.day + 1)
            
            sleep_seconds = (next_run - now).total_seconds()
            await asyncio.sleep(sleep_seconds)
            
            result = await run_purge_jobs()
            logger.info(f"Daily purge job completed: {result}")
        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.error(f"Daily purge scheduler error: {e}")
            await asyncio.sleep(60)


async def resume_processing_scheduler():
    """Background scheduler for resume processing."""
    while True:
        try:
            await asyncio.sleep(RESUME_PROCESSING_INTERVAL)
            result = await run_resume_processing_jobs()
            if result.get("processed", 0) > 0 or result.get("retried", 0) > 0:
                logger.info(f"Resume processing job completed: {result}")
        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.error(f"Resume processing scheduler error: {e}")
            await asyncio.sleep(60)


# Task references for cleanup
_purge_task: asyncio.Task = None
_daily_purge_task: asyncio.Task = None
_resume_processing_task: asyncio.Task = None


async def start_background_jobs():
    """Start background maintenance jobs."""
    global _purge_task, _daily_purge_task, _resume_processing_task
    _purge_task = asyncio.create_task(background_purge_scheduler())
    _daily_purge_task = asyncio.create_task(daily_purge_scheduler())
    _resume_processing_task = asyncio.create_task(resume_processing_scheduler())


async def stop_background_jobs():
    """Stop background maintenance jobs."""
    global _purge_task, _daily_purge_task, _resume_processing_task
    if _purge_task:
        _purge_task.cancel()
        try:
            await _purge_task
        except asyncio.CancelledError:
            pass
    if _daily_purge_task:
        _daily_purge_task.cancel()
        try:
            await _daily_purge_task
        except asyncio.CancelledError:
            pass
    if _resume_processing_task:
        _resume_processing_task.cancel()
        try:
            await _resume_processing_task
        except asyncio.CancelledError:
            pass
    if _daily_purge_task:
        _daily_purge_task.cancel()
        try:
            await _daily_purge_task
        except asyncio.CancelledError:
            pass