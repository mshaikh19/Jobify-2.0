import asyncio
from unittest.mock import AsyncMock, MagicMock

import pytest
from bson import ObjectId
from fastapi import HTTPException

from app.api.v1 import messages as msg_api
from app.schemas.message import ConversationCreate


def test_non_participant_cannot_create_conversation():
    with pytest.raises(HTTPException) as exc:
        asyncio.run(
            msg_api.create_conversation(
                ConversationCreate(
                    participant_ids=["user-a", "user-b"],
                    participant_names={"user-a": "A", "user-b": "B"},
                    participant_roles={"user-a": "employer", "user-b": "job_seeker"},
                ),
                {"id": "outsider-1"},
            )
        )
    assert exc.value.status_code == 403


def test_non_participant_cannot_report_abuse(monkeypatch):
    conv_id = str(ObjectId())
    fake_db = MagicMock()
    fake_db.conversations.find_one = AsyncMock(
        return_value={"_id": ObjectId(conv_id), "participant_ids": ["user-a", "user-b"]}
    )
    monkeypatch.setattr(msg_api, "db", fake_db)

    with pytest.raises(HTTPException) as exc:
        asyncio.run(
            msg_api.report_abuse(
                msg_api.AbuseReportCreate(conversation_id=conv_id, reason="Spam"),
                {"id": "outsider-1"},
            )
        )
    assert exc.value.status_code == 403


def test_rate_limit_blocks_excessive_messages():
    user_id = "rate-limit-test-user"
    msg_api._message_timestamps[user_id] = []
    for _ in range(msg_api._RATE_LIMIT_MAX_MESSAGES):
        msg_api._check_rate_limit(user_id)

    with pytest.raises(HTTPException) as exc:
        msg_api._check_rate_limit(user_id)
    assert exc.value.status_code == 429


def test_unread_message_count_sums_persisted_conversations(monkeypatch):
    fake_db = MagicMock()

    class FakeCursor:
        def __init__(self, docs):
            self._docs = iter(docs)

        def __aiter__(self):
            return self

        async def __anext__(self):
            try:
                return next(self._docs)
            except StopIteration:
                raise StopAsyncIteration

    fake_db.conversations.find = MagicMock(
        return_value=FakeCursor([{"unread_count": 2}, {"unread_count": 3}])
    )
    monkeypatch.setattr(msg_api, "db", fake_db)

    res = asyncio.run(msg_api.get_unread_message_count({"id": "user-a"}))
    assert res["unread_count"] == 5
