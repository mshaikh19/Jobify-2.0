from fastapi import APIRouter, Depends
from pydantic import BaseModel
from app.api.deps import get_current_user
from app.core.database import db
from datetime import datetime, timezone

router = APIRouter(prefix="/analytics", tags=["Analytics"])

class EventIn(BaseModel):
    event: str
    step: str = ""
    meta: dict = {}

@router.post("/onboarding")
async def log_onboarding_event(body: EventIn, current_user: dict = Depends(get_current_user)):
    await db.onboarding_events.insert_one({
        "user_id": current_user["id"],
        "event": body.event,
        "step": body.step,
        "meta": body.meta,
        "created_at": datetime.now(timezone.utc),
    })
    return {"ok": True}

@router.get("/onboarding")
async def get_onboarding_events(current_user: dict = Depends(get_current_user)):
    cursor = db.onboarding_events.find({"user_id": current_user["id"]}).sort("created_at", -1).limit(100)
    items = []
    async for e in cursor:
        e["_id"] = str(e["_id"])
        items.append(e)
    return items
