import asyncio
import copy
import json
import logging
import os
import pickle
import sys
import unicodedata

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "BE"))

import app.services.scoring as scoring_module
from app.services.scoring import ScoringRequest, locate_quote, score_answer

TRANSCRIPT = (
    "Dạ, em dùng, ừm, Redis cache để giảm 40% latency cho API. "
    "Then we measured the hit rate, and I wrote the service in C++."
)
QUESTION = "Bạn giảm latency cho hệ thống gợi ý như thế nào?"
IDEAL = "Measure a baseline first, then add caching with a clear invalidation policy."


def _located(quote, transcript=TRANSCRIPT, sources=()):
    span = locate_quote(quote, transcript, sources)
    return None if span is None else transcript[span[0]:span[1]]


@pytest.mark.parametrize(
    "quote, expected",
    [
        ("để giảm 40% latency cho API", "để giảm 40% latency cho API"),
        ("“ĐỂ GIẢM 40% LATENCY, cho api...”", "để giảm 40% latency cho API"),
        ("we  measured\nthe hit-rate", "we measured the hit rate"),
        ("giảm 40% latency cho API. Then we measured", "giảm 40% latency cho API. Then we measured"),
        ("em dùng Redis cache", "em dùng, ừm, Redis cache"),
        ("the service in C++", "the service in C++"),
    ],
    ids=["exact", "case-punctuation", "whitespace-hyphen", "mixed-vi-en", "hesitation", "symbol-suffix"],
)
def test_supported_quote_returns_the_candidates_own_words(quote, expected):
    assert _located(quote) == expected


@pytest.mark.parametrize("quote_form", ["NFC", "NFD"])
@pytest.mark.parametrize("transcript_form", ["NFC", "NFD"])
def test_diacritics_match_across_unicode_forms_and_offsets_index_the_original(quote_form, transcript_form):
    transcript = unicodedata.normalize(transcript_form, "Thưa anh, Ừm, tiếng Việt ổn định ở trường hợp này.")
    quote = unicodedata.normalize(quote_form, "TIẾNG VIỆT ổn định")

    assert _located(quote, transcript) == unicodedata.normalize(transcript_form, "tiếng Việt ổn định")


@pytest.mark.parametrize(
    "quote",
    [
        "em từng quản lý đội 50 kỹ sư",
        "em sử dụng Redis để tăng tốc",
        "em dùng Redis để giảm latency",
        "giảm 50% latency cho API",
        "để giàm 40% latency",
        "the service in C",
        "Redis",
        "hit rate",
        "ừm, um, uh",
        "",
        "...",
    ],
    ids=[
        "fabricated", "paraphrase", "words-left-out", "changed-number", "changed-diacritic", "c-is-not-cpp",
        "one-word", "two-words", "hesitations-only", "empty", "punctuation-only",
    ],
)
def test_unsupported_quote_is_rejected(quote):
    assert locate_quote(quote, TRANSCRIPT) is None


@pytest.mark.parametrize("quote", ["lương là 500", "000 đồng và giảm", "5% latency cho API"])
def test_quote_cannot_cut_a_number_at_its_separator(quote):
    assert locate_quote(quote, "Lương là 500.000 đồng và giảm 4.5% latency cho API") is None


def test_empty_transcript_supports_nothing():
    assert locate_quote("em dùng Redis cache", "") is None


@pytest.mark.parametrize("source", [QUESTION, IDEAL], ids=["question", "reference"])
def test_quote_the_candidate_only_echoed_is_rejected(source):
    echoed = " ".join(source.split()[1:5])
    transcript = f"{source} Em sẽ đo p95 trước."

    assert locate_quote(echoed, transcript) is not None
    assert locate_quote(echoed, transcript, [source]) is None
    assert locate_quote("Em sẽ đo p95 trước", transcript, [source]) is not None


def _request(**overrides):
    fields = {
        "answer_text": TRANSCRIPT, "ideal_answer": IDEAL, "question_text": QUESTION, "role": "backend",
        "level": "junior", "category": "system design", "difficulty": "medium", "preferred_language": "vi",
        "force_language": True, **overrides,
    }
    return ScoringRequest(**fields)


def _criterion(name, **fields):
    return {"name": name, "score": 4, "assessment": "strong", "evidence": f"Nhận xét {name}", **fields}


def _score(monkeypatch, criteria, **overrides):
    async def fake_completion(**_):
        return {"content": json.dumps({"language": "vi", "criteria": criteria}, ensure_ascii=False)}

    monkeypatch.setattr(scoring_module, "create_chat_completion", fake_completion)
    # Called directly: score_answer would hide an error here behind the heuristic fallback.
    return asyncio.run(scoring_module._score_with_deepseek(_request(**overrides)))


def test_model_quotes_are_verified_dropped_and_located_without_changing_the_score(monkeypatch, caplog):
    fabricated = "em từng quản lý đội 50 kỹ sư"
    criteria = [
        _criterion("Reasoning & Analysis", quote="EM DÙNG Redis cache"),
        _criterion("Communication", quote=fabricated),
        _criterion("Solution & Recommendation", quote="Clear choice; justified trade-offs"),
    ]

    with caplog.at_level(logging.INFO):
        result = _score(monkeypatch, criteria, answer_text=f"{TRANSCRIPT} Clear choice; justified trade-offs.")
    score, feedback = result

    supported, unsupported, rubric_echo = result.criteria
    assert supported["quote"] == "em dùng, ừm, Redis cache"
    assert supported["quote_verified"] is True
    assert TRANSCRIPT[supported["quote_start"]:supported["quote_end"]] == supported["quote"]
    for item in (unsupported, rubric_echo):
        assert (item["quote"], item["quote_verified"], item["quote_start"], item["quote_end"]) == ("", False, None, None)
    assert score == 8.0
    assert feedback.count("Trích dẫn:") == 1
    assert "Trích dẫn: “em dùng, ừm, Redis cache” | Đánh giá: Nhận xét Reasoning & Analysis" in feedback
    assert "- Giao tiếp - strong: Đánh giá: Nhận xét Communication" in feedback

    messages = [record.getMessage() for record in caplog.records if "quote" in record.getMessage().lower()]
    assert len(messages) == 1 and "2" in messages[0]
    assert "kỹ sư" not in caplog.text and "Redis" not in caplog.text


@pytest.mark.parametrize("fields", [{}, {"quote": None}, {"quote": 7}, {"quote": ["a", 1]}, {"quote": {"text": "x"}}])
def test_missing_or_malformed_quote_leaves_the_criterion_unsupported(monkeypatch, fields):
    result = _score(monkeypatch, [_criterion("Communication", **fields)])

    assert result.criteria[0]["quote_verified"] is False
    assert "Nhận xét Communication" in result[1]
    assert "Trích dẫn:" not in result[1]


def test_result_survives_copy_and_pickle_like_the_plain_tuple_it_replaces(monkeypatch):
    result = _score(monkeypatch, [_criterion("Communication", quote="em dùng Redis cache")])

    for clone in (copy.deepcopy(result), pickle.loads(pickle.dumps(result))):
        assert clone == result and clone.criteria == result.criteria


@pytest.mark.parametrize("plan_tier", ["free", "free_trial", " Free "])
def test_free_plans_get_no_quote_in_text_or_structured_result(monkeypatch, plan_tier):
    result = _score(
        monkeypatch, [_criterion("Communication", quote="em dùng Redis cache")], plan_tier=plan_tier,
    )

    assert result.criteria == [{"name": "Communication", "assessment": "strong"}]
    assert "Redis" not in result[1]


def test_every_score_answer_path_unpacks_as_a_pair_and_has_criteria(monkeypatch):
    monkeypatch.setattr(scoring_module, "_deepseek_is_enabled", lambda: False)

    heuristic = asyncio.run(score_answer(_request()))
    score, feedback = heuristic
    assert score > 0 and "Trích dẫn:" in feedback
    for item in heuristic.criteria:
        if item["quote_verified"]:
            assert TRANSCRIPT[item["quote_start"]:item["quote_end"]] == item["quote"]

    for answer in ("", "em dùng cache"):
        guarded = asyncio.run(score_answer(_request(answer_text=answer)))
        assert len(guarded) == 2 and guarded.criteria == []
