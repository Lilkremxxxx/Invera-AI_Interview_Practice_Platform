import asyncio
import json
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
from app.services import scoring
from app.services.adaptive_interview import score_follow_up_answer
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


def _client(db):
    app = FastAPI()
    app.include_router(sessions.router, prefix="/api/sessions")
    app.dependency_overrides[get_current_user] = lambda: USER
    app.dependency_overrides[get_db] = lambda: db
    return TestClient(app)


def _submit(db):
    response = _client(db).post(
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


def test_a_failed_transcription_cannot_get_a_follow_up_on_request(db, monkeypatch):
    async def generate(**kwargs):
        pytest.fail("there is no answer to follow up")

    monkeypatch.setattr(sessions, "generate_follow_up_question", generate)
    db.row.update(answer_text="[Lỗi STT]", feedback="Lỗi xử lý.")

    response = _client(db).post(f"/api/sessions/{SESSION_ID}/answers/{ANSWER_ID}/follow-up")

    assert response.status_code == 400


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


# --- the rubric weights follow the questions, not what the candidate said ---

ORIGINAL_ANSWER = "We split the monolith into microservices and debugged the algorithm behind the marketing roadmap."
FOLLOW_UP_ANSWER = (
    "We kept one queue per team because each team deploys on its own. First we measured the load, then we moved the "
    "slowest part. For example, billing went from 900 ms to 200 ms, but the cost went up."
)


def _score_follow_up(monkeypatch, *, reply=None, **changes):
    """Returns the result and the payloads the model received. Without a reply the keyword heuristic scores."""
    payloads = []

    async def chat(*, user_prompt, **_):
        payloads.append(json.loads(user_prompt))
        return {"content": reply}

    monkeypatch.setattr(scoring, "_deepseek_is_enabled", lambda: reply is not None)
    monkeypatch.setattr(scoring, "create_chat_completion", chat)
    fields = {
        "original_question_text": "What did you do in your last job?", "original_answer_text": ORIGINAL_ANSWER,
        "follow_up_question_text": "Why did you choose that?", "follow_up_answer_text": FOLLOW_UP_ANSWER, "role": "backend",
        "level": "mid", "category": "General", "difficulty": "easy", "major": "technology", "preferred_language": "en",
        "force_language": True, **changes,
    }
    return asyncio.run(score_follow_up_answer(**fields)), payloads


def _reply(quote=""):
    scores = zip(scoring._CRITERIA_DESCRIPTORS, [5, 3, 4, 2, 1, 4])
    return json.dumps({"criteria": [{"name": name, "score": score, "quote": quote} for name, score in scores]})


@pytest.mark.parametrize(
    "questions, expected_type, expected_score",
    [
        ({}, "theory", 6.9),
        ({"original_question_text": "How would you design a system with microservices?"}, "system_design", 6.3),
        ({"follow_up_question_text": "How do the microservices talk to each other?"}, "system_design", 6.3),
    ],
    ids=["only-the-answer-mentions-it", "original-question", "follow-up-question"],
)
def test_the_model_path_takes_the_type_from_the_questions(monkeypatch, questions, expected_type, expected_score):
    result, [payload] = _score_follow_up(monkeypatch, reply=_reply(), **questions)

    assert (payload["question"]["question_type_hint"], result[0], result.source) == (expected_type, expected_score, "model")
    assert ORIGINAL_ANSWER in payload["question"]["text"]  # the model still gets it as context


@pytest.mark.parametrize("answer", [FOLLOW_UP_ANSWER, "Too short."], ids=["fallback", "guard"])
def test_every_type_detection_sees_only_the_questions(monkeypatch, answer):
    seen = []
    for name in ("_detect_question_type", "_detect_task_type"):
        real = getattr(scoring, name)
        monkeypatch.setattr(scoring, name, lambda category, text, *rest, real=real: seen.append(text) or real(category, text, *rest))

    _score_follow_up(monkeypatch, follow_up_answer_text=answer)

    assert set(seen) == {"What did you do in your last job?\nWhy did you choose that?"}


def test_repeating_the_original_answer_is_still_not_evidence(monkeypatch):
    repeated = "split the monolith into microservices"

    result, _ = _score_follow_up(
        monkeypatch, reply=_reply(repeated), follow_up_answer_text=f"As I said, we {repeated}. {FOLLOW_UP_ANSWER}"
    )

    assert {item["quote_verified"] for item in result.criteria} == {False}
