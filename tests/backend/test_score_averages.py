import asyncio
import json
import re
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

import pytest

BE = Path(__file__).resolve().parents[2] / "BE"
sys.path.insert(0, str(BE))

from app.api.endpoints import sessions
from app.services import evaluation
from app.services.scoring import AVERAGE_SCORE

NOW = datetime(2026, 6, 18, tzinfo=timezone.utc)


def _bundle(*answers):
    class Db:
        async def fetchrow(self, query, *args):
            return {
                "id": uuid.uuid4(), "role": "backend", "level": "junior", "major": None, "mode": "camera", "status": "COMPLETED",
                "created_at": NOW, "completed_at": NOW,
            }

        async def fetch(self, query, *args):
            if "FROM answers a" not in query:
                return [{"id": 1, "text": "Q", "category": "C", "difficulty": "easy"}]
            return [
                {"question_id": 1, "answer_text": "x", "feedback": "y", "score": score, "score_source": source}
                for score, source in answers
            ]

    return asyncio.run(sessions._load_session_bundle(Db(), session_id=uuid.uuid4(), user_id=uuid.uuid4()))


@pytest.mark.parametrize(
    "answers, average",
    [
        ([(8.0, "model"), (0.0, "error"), (4.0, "fallback")], 6.0),
        ([(8.0, None), (0.0, None), (1.0, "guard")], 3.0),
        ([(0.0, "guard")], 0.0),
        ([(0.0, "error"), (0.0, "error")], None),
    ],
    ids=["an-error-is-not-counted", "everything-else-is", "a-real-zero-stays-zero", "only-errors"],
)
def test_the_session_average(answers, average):
    assert _bundle(*answers)["avg_score"] == average


@pytest.mark.parametrize("build", [sessions.build_sessions_pdf, sessions.build_sessions_docx])
def test_an_export_without_an_average_still_builds(build):
    payload = sessions._session_pdf_payload(_bundle((0.0, "error")), "vi")

    assert payload["avg_score_label"] is None
    assert build(sessions=[payload], language="vi", export_all=False)


def test_every_average_in_sql_uses_the_shared_rule():
    # The stand-in databases cannot run SQL. tests/smoke/queue_postgres.sh checks what the rule gives.
    assert "score_source IS DISTINCT FROM 'error'" in AVERAGE_SCORE
    by_hand = [
        line.strip()
        for path in (BE / "app").rglob("*.py")
        for line in path.read_text(encoding="utf-8").splitlines()
        if re.search(r"AVG\(", line) and not line.startswith("AVERAGE_SCORE = ")
    ]
    # Both already leave out every 0, and an error is always stored as 0.
    assert by_hand == [
        "SELECT ROUND(AVG(a.score)::numeric, 1)::float",
        "COALESCE(ROUND(AVG(CASE WHEN score > 0 THEN score END)::numeric, 1)::float, 0.0) AS avg_score",
    ]


def _report_prompt(monkeypatch, *, language, pauses=0, previous_pauses=0, previous_average=5.0, answers=((8.0, "model"),)):
    """Returns the system prompt and the payload of the session report."""
    sent = {}

    class Db:
        async def fetch(self, query, *args):
            if "JOIN questions q" not in query:
                return [{"telemetry_data": json.dumps({"longPausesCount": previous_pauses}), "score": 5.0}]
            return [
                {
                    "question_text": "Q", "category": "C", "answer_text": "A", "feedback": "F", "score": score, "score_source": source,
                    "telemetry_data": json.dumps({"longPausesCount": pauses, "fillerWordsCount": 2}),
                }
                for score, source in answers
            ]

        async def fetchrow(self, query, *args):
            if "avg_score" in query:
                return {"id": uuid.uuid4(), "role": "backend", "level": "junior", "created_at": NOW, "avg_score": previous_average}
            return {"user_id": uuid.uuid4(), "created_at": NOW}

    async def chat(*, system_prompt, user_prompt, **_):
        sent.update(system=system_prompt, payload=json.loads(user_prompt))
        return {"content": '{"evaluation_report": "r", "practice_plan": "p"}'}

    monkeypatch.setattr(evaluation, "create_chat_completion", chat)
    asyncio.run(
        evaluation.generate_session_evaluation_and_plan(
            Db(), session_id=uuid.uuid4(), role="backend", level="junior", major="technology", language=language
        )
    )
    return sent["system"], sent["payload"]


def test_the_report_gets_no_score_for_an_answer_that_was_not_judged(monkeypatch):
    _, payload = _report_prompt(monkeypatch, language="en", answers=[(8.0, "model"), (0.0, "error"), (0.0, None)])

    assert [item["score"] for item in payload["interview_session"]] == [8.0, None, 0.0]


@pytest.mark.parametrize("language", ["vi", "en"])
def test_the_report_says_when_the_previous_session_has_no_average(monkeypatch, language):
    assert "5.0/10" in _report_prompt(monkeypatch, language=language)[1]["previous_session_metrics"]

    metrics = _report_prompt(monkeypatch, language=language, previous_average=None)[1]["previous_session_metrics"]
    assert "None" not in metrics


PAUSE_WORDS = re.compile(r"pause|khoảng dừng", re.IGNORECASE)


@pytest.mark.parametrize("language", ["vi", "en"])
def test_the_report_does_not_mention_pauses_that_were_not_measured(monkeypatch, language):
    system, payload = _report_prompt(monkeypatch, language=language)

    assert not PAUSE_WORDS.search(system)
    assert not PAUSE_WORDS.search(json.dumps(payload, ensure_ascii=False))
    assert payload["interview_session"][0]["telemetry"] == {"fillerWordsCount": 2}


@pytest.mark.parametrize("language, label", [("vi", "dừng dài"), ("en", "Long Pauses")])
def test_the_report_keeps_pauses_that_were_measured(monkeypatch, language, label):
    system, payload = _report_prompt(monkeypatch, language=language, pauses=4, previous_pauses=3)

    assert PAUSE_WORDS.search(system)
    assert re.search(rf"{label}.*: 4", payload["current_session_metrics"])
    assert re.search(rf"{label}.*: 3", payload["previous_session_metrics"])
    assert payload["interview_session"][0]["telemetry"] == {"longPausesCount": 4, "fillerWordsCount": 2}
