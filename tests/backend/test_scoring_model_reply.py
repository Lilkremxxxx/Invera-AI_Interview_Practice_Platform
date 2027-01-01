import json
import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "BE"))

import app.services.scoring as scoring
from app.services.scoring import ScoringRequest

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
