import asyncio
import copy
import json
import os
import pickle
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "BE"))

import app.services.scoring as scoring
from app.services.deepseek_client import DeepSeekAPIError
from app.services.scoring import ScoredAnswer, ScoringRequest

CRITERIA = list(scoring._CRITERIA_DESCRIPTORS)
ANSWER = (
    "A hash map stores each value under a key. The key is hashed into a bucket, so a lookup takes constant time "
    "on average, but many collisions make it slower."
)


def _request(**changes):
    fields = {
        "answer_text": ANSWER, "ideal_answer": "Maps keys to values with constant-time lookup.",
        "question_text": "What does a hash map do?", "role": "backend", "level": "mid",
        "category": "Fundamentals", "difficulty": "easy", "force_language": True, **changes,
    }
    return ScoringRequest(**fields)


def _reply(scores, **extra):
    """`scores`: one value per criterion, in rubric order."""
    criteria = [{"name": name, "score": score} for name, score in zip(CRITERIA, scores)]
    return json.dumps({"criteria": criteria, **extra})


# --- criterion scores must be numbers from 1 to 5 ---


@pytest.mark.parametrize(
    "bad", [50, 8, 5.1, 0, -3, "50", "good", "4/5", "", True, [4], {"value": 4}, float("nan"), float("inf"), 10**400],
    ids=lambda bad: repr(bad)[:12],
)
def test_one_score_off_the_scale_makes_the_reply_invalid(bad):
    with pytest.raises(ValueError, match="from 1 to 5") as caught:
        scoring._normalize_model_response(_reply([4, 4, 4, 4, 4, bad]), _request())
    assert repr(bad) not in str(caught.value)  # the evaluation harness stores this message


@pytest.mark.parametrize(
    "scores, overall",
    [
        ([1] * 6, 2.0),
        ([5] * 6, 10.0),
        (["4"] * 6, 8.0),
        ([3.5] * 6, 7.0),
        ([4, 4, 4, 4, 4, "N/A"], 8.0),
        ([4, 4, 4, 4, 4, None], 8.0),
        ([4, 4], 8.0),
    ],
    ids=["lowest", "highest", "text", "fraction", "not-applicable", "null", "missing"],
)
def test_scores_on_the_scale_are_kept(scores, overall):
    assert scoring._normalize_model_response(_reply(scores), _request())["score"] == overall


@pytest.mark.parametrize(
    "reply",
    ["{}", _reply([]), _reply(["N/A"] * 6), json.dumps({"criteria": [{"name": "Style", "score": 4}]})],
    ids=["empty", "no-criteria", "all-not-applicable", "unknown-criterion"],
)
def test_a_reply_that_scores_no_rubric_criterion_is_invalid_instead_of_zero(reply):
    with pytest.raises(ValueError, match="no rubric criterion"):
        scoring._normalize_model_response(reply, _request())


# --- the product's own question type decides the weights ---


@pytest.mark.parametrize("echo", [*scoring._TASK_TYPE_WEIGHTS, "ANSWER TEXT", "", None, ["coding"], {"type": "coding"}], ids=str)
def test_the_type_the_model_echoes_does_not_change_the_score(echo, caplog):
    reply = _reply([5, 3, 4, 2, 1, 4], question_type=echo)

    result = scoring._normalize_model_response(reply, _request())

    # theory weights at mid level: (5*15 + 3*35 + 4*25 + 2*10 + 1*5 + 4*10) / 100 = 3.45, doubled = 6.9.
    assert result["score"] == 6.9
    warnings = [record.getMessage() for record in caplog.records]
    if not echo or echo == "theory":
        assert warnings == []
    else:
        assert len(warnings) == 1 and "theory" in warnings[0]
        assert (echo if echo in list(scoring._TASK_TYPE_WEIGHTS) else "unrecognised") in warnings[0]
        assert "ANSWER TEXT" not in warnings[0]


# --- the result says which path scored the answer ---


def _score(monkeypatch, reply, enabled=True, **changes):
    async def fake_chat(**_):
        if isinstance(reply, Exception):
            raise reply
        return {"content": reply}

    monkeypatch.setattr(scoring, "_deepseek_is_enabled", lambda: enabled)
    monkeypatch.setattr(scoring, "create_chat_completion", fake_chat)
    return asyncio.run(scoring.score_answer(_request(**changes)))


def test_a_model_score_says_so(monkeypatch, caplog):
    result = _score(monkeypatch, _reply([4] * 6))

    score, _feedback = result
    assert (score, result.source) == (8.0, "model")
    assert "fell back" not in caplog.text


@pytest.mark.parametrize("language", ["en", "vi"])
@pytest.mark.parametrize("answer", ["", "Too short.", "xkcdqwrt bvnmzxpl qwrtpsdf ghjklzxc"], ids=["empty", "short", "random"])
def test_an_answer_the_model_never_sees_is_marked_guard(monkeypatch, answer, language):
    result = _score(monkeypatch, AssertionError("must not be called"), answer_text=answer, preferred_language=language)
    assert result.source == "guard"


@pytest.mark.parametrize(
    "reply, reason",
    [
        (DeepSeekAPIError("HTTP 500: SECRET BODY"), "DeepSeekAPIError"),
        (RuntimeError("SECRET BODY"), "RuntimeError"),
        ("SECRET BODY", "JSONDecodeError"),
        (_reply([4, 4, 4, 4, 4, 50], summary="SECRET BODY"), "ValueError"),
    ],
    ids=["api-error", "unexpected-error", "not-json", "off-scale"],
)
def test_a_fallback_is_marked_and_logged_without_any_text(monkeypatch, caplog, reply, reason):
    result = _score(monkeypatch, reply)

    score, feedback = result
    assert result.source == "fallback"
    assert score > 0 and feedback
    [record] = caplog.records
    assert (record.levelname, record.exc_info) == ("WARNING", None)
    assert reason in record.getMessage()
    assert "SECRET" not in caplog.text and "hash map" not in caplog.text


def test_a_switched_off_model_is_a_logged_fallback_too(monkeypatch, caplog):
    result = _score(monkeypatch, AssertionError("must not be called"), enabled=False)

    assert result.source == "fallback"
    [record] = caplog.records
    assert record.levelname == "WARNING" and "ModelDisabled" in record.getMessage()


def test_source_survives_copy_and_pickle_and_is_optional(monkeypatch):
    result = _score(monkeypatch, _reply([4] * 6))

    assert copy.deepcopy(result).source == pickle.loads(pickle.dumps(result)).source == "model"
    assert ScoredAnswer(7.0, "text", []).source is None


# --- the telemetry the model is shown ---


@pytest.mark.parametrize(
    "telemetry, shown",
    [
        ({"longPausesCount": 0, "fillerWordsCount": 0}, {"fillerWordsCount": 0}),
        ({"longPausesCount": 2, "fillerWordsCount": 1}, {"longPausesCount": 2, "fillerWordsCount": 1}),
        ({"longPausesCount": 0}, None),
    ],
    ids=["not-measured", "measured", "nothing-left"],
)
def test_the_model_is_not_told_about_pauses_nobody_measured(monkeypatch, telemetry, shown):
    sent = {}

    async def fake_chat(*, user_prompt, **_):
        sent.update(json.loads(user_prompt))
        return {"content": _reply([4] * 6)}

    monkeypatch.setattr(scoring, "create_chat_completion", fake_chat)
    before = dict(telemetry)
    asyncio.run(scoring._score_with_deepseek(_request(telemetry_data=telemetry)))

    assert sent.get("candidate_video_telemetry") == shown
    assert telemetry == before  # stored with the answer later
