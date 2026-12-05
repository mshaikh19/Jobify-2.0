from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class NotificationResponse(BaseModel):
    id: str
    kind: str
    title: str
    body: Optional[str] = None
    application_id: Optional[str] = None
    job_id: Optional[str] = None
    action_required: bool = False
    read_at: Optional[datetime] = None
    created_at: datetime


class NotificationList(BaseModel):
    items: List[NotificationResponse] = Field(default_factory=list)
    unread_count: int = 0
