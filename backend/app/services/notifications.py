"""In-app notifications for application stage changes and interviews.

Notifications are a delivery mechanism, not a source of truth: the application
record remains authoritative. Candidate notifications only ever contain text the
candidate is allowed to read; internal notes are never passed here.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from app.core.database import db
from app.sockets.message_socket import sio


async def notify(
    user_id: Optional[str],
    *,
    kind: str,
    title: str,
    body: Optional[str] = None,
    application_id: Optional[str] = None,
    job_id: Optional[str] = None,
    action_required: bool = False,
    dedupe_key: Optional[str] = None,
) -> None:
    """Write one notification. Failures are non-fatal for the caller."""
    if not user_id:
        return
    now = datetime.now(timezone.utc)
    doc = {
        "user_id": str(user_id),
        "kind": kind,
        "title": title,
        "body": body,
        "application_id": str(application_id) if application_id else None,
        "job_id": str(job_id) if job_id else None,
        "action_required": bool(action_required),
        "read_at": None,
        "created_at": now,
        "dedupe_key": dedupe_key,
    }
    try:
        if dedupe_key:
            await db.notifications.update_one(
                {"user_id": str(user_id), "dedupe_key": dedupe_key},
                {"$setOnInsert": doc},
                upsert=True,
            )
        else:
            await db.notifications.insert_one(doc)
    except Exception:
        # A notification is best-effort; never fail the stage change because of it.
        return

    # Emit real-time socket event for action_required notifications
    if action_required:
        try:
            await sio.emit(
                "notification",
                {
                    "kind": kind,
                    "title": title,
                    "body": body,
                    "application_id": application_id,
                    "job_id": job_id,
                    "action_required": True,
                    "created_at": now.isoformat(),
                },
                room=f"user_{user_id}",
            )
        except Exception:
            # Socket emission is best-effort
            pass
