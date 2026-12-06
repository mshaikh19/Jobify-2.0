from datetime import datetime, timezone
from typing import List

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pymongo import ReturnDocument

from app.api.deps import get_current_user
from app.core.database import db
from app.schemas.notification import NotificationList, NotificationResponse

router = APIRouter(prefix="/notifications", tags=["Notifications"])


def _view(doc: dict) -> dict:
    return {
        "id": str(doc.get("_id") or doc.get("id") or ""),
        "kind": doc.get("kind") or "system",
        "title": doc.get("title") or "Update",
        "body": doc.get("body"),
        "application_id": doc.get("application_id"),
        "job_id": doc.get("job_id"),
        "action_required": bool(doc.get("action_required")),
        "read_at": doc.get("read_at"),
        "created_at": doc.get("created_at") or datetime.now(timezone.utc),
    }


@router.get("", response_model=NotificationList)
async def list_notifications(
    unread_only: bool = Query(False),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(get_current_user),
):
    """Return only the signed-in user's notifications, newest first."""
    query = {"user_id": str(current_user["id"])}
    if unread_only:
        query["read_at"] = None

    items: List[dict] = []
    cursor = db.notifications.find(query).sort("created_at", -1).limit(limit)
    async for doc in cursor:
        items.append(_view(doc))

    unread_count = await db.notifications.count_documents(
        {"user_id": str(current_user["id"]), "read_at": None}
    )
    return {"items": items, "unread_count": unread_count}


@router.post("/{notification_id}/read", response_model=NotificationResponse)
async def mark_read(notification_id: str, current_user: dict = Depends(get_current_user)):
    if not ObjectId.is_valid(notification_id):
        raise HTTPException(status_code=400, detail="Invalid notification ID format")

    now = datetime.now(timezone.utc)
    result = await db.notifications.find_one_and_update(
        {"_id": ObjectId(notification_id), "user_id": str(current_user["id"])},
        {"$set": {"read_at": now}},
        return_document=ReturnDocument.AFTER,
    )
    if not result:
        raise HTTPException(status_code=404, detail="Notification not found")
    return _view(result)


@router.post("/read-all", status_code=status.HTTP_204_NO_CONTENT)
async def mark_all_read(current_user: dict = Depends(get_current_user)):
    await db.notifications.update_many(
        {"user_id": str(current_user["id"]), "read_at": None},
        {"$set": {"read_at": datetime.now(timezone.utc)}},
    )
    return None
