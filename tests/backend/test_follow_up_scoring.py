import asyncio
import os
import re
import sys
import uuid
from datetime import datetime, timezone

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "BE"))

from app.api.endpoints import sessions
from app.api.endpoints.auth import get_current_user
from app.db.session import get_db
from app.schemas.user import UserOut
from app.services.scoring import ScoredAnswer

USER = UserOut(
    id=uuid.uuid4(), email="candidate@example.com", created_at="2026-05-05T00:00:00Z", full_name="Candidate", is_admin=False
)
SESSION_ID, ANSWER_ID = uuid.uuid4(), uuid.uuid4()


class FollowUpDb:
    """One scored answer with one follow-up. A SELECT returns only the columns it names."""

    def __init__(self):
        self.row = {
            "id": ANSWER_ID, "session_id": SESSION_ID, "question_id": 1, "answer_text": "An answer", "score": 7.0,
            "score_source": "model", "feedback": "Good", "telemetry_data": None, "submitted_at": datetime.now(timezone.utc),
            "follow_up_id": uuid.uuid4(), "follow_up_question_text": "Why?", "follow_up_answer_text": "", "follow_up_score": 0.0,
            "follow_up_score_source": None, "follow_up_feedback": "",
        }

    async def fetchrow(self, query, *args):
        if "JOIN questions q" in query:
            return {
                "text": "Q", "text_en": "Q", "text_vi": "Q", "category": "C", "category_en": "C", "category_vi": "C",
                "difficulty": "easy", "role": "backend", "level": "junior", "major": None,
            }
        if "LEFT JOIN interview_follow_ups" in query:
            return {name: value for name, value in self.row.items() if re.search(rf"\b{name}\b", query)}
        assert "FROM interview_follow_ups" in query
        return {"question_text": self.row["follow_up_question_text"]}

    async def execute(self, query, *args):
        assert "UPDATE interview_follow_ups" in query
        for column, number in re.findall(r"(answer_text|score|score_source|feedback) = \$(\d)", query):
            self.row[f"follow_up_{column}"] = args[int(number) - 1]


@pytest.fixture
def db():
    return FollowUpDb()


def _submit(db):
    app = FastAPI()
    app.include_router(sessions.router, prefix="/api/sessions")
    app.dependency_overrides[get_current_user] = lambda: USER
    app.dependency_overrides[get_db] = lambda: db
    response = TestClient(app).post(
        f"/api/sessions/{SESSION_ID}/answers/{ANSWER_ID}/submit-follow-up", json={"answer_text": "Because of latency"}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["score_source"] == "model"  # the main answer keeps its own
    return body["follow_up_score"], body["follow_up_feedback"], body["follow_up_score_source"]


@pytest.mark.parametrize("source", ["model", "guard", "fallback"])
def test_the_source_of_a_follow_up_score_is_stored_and_returned(db, monkeypatch, source):
    async def score(**kwargs):
        return ScoredAnswer(6.0, "Fine", [], source)

    monkeypatch.setattr(sessions, "score_follow_up_answer", score)

    assert _submit(db) == (6.0, "Fine", source)


def test_a_follow_up_scoring_error_is_stored_and_returned(db, monkeypatch):
    async def score(**kwargs):
        raise RuntimeError

    monkeypatch.setattr(sessions, "score_follow_up_answer", score)
    db.row["follow_up_score_source"] = "model"

    assert _submit(db) == (0, "Lỗi chấm follow-up.", "error")


def test_a_session_returns_the_source_of_every_score():
    row = FollowUpDb().row | {"score_source": "fallback", "follow_up_score_source": "guard"}

    class Db:
        async def fetchrow(self, query, *args):
            return {"role": "backend", "level": "junior", "major": None}

        async def fetch(self, query, *args):
            if "FROM answers a" not in query:
                return [{"id": 1}]
            return [{name: value for name, value in row.items() if re.search(rf"\b{name}\b", query)}]

    bundle = asyncio.run(sessions._load_session_bundle(Db(), session_id=SESSION_ID, user_id=USER.id))

    answer = sessions._serialize_answer_row(bundle["answers_rows"][0])
    assert (answer.score_source, answer.follow_up_score_source) == ("fallback", "guard")
