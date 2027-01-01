import csv
import json
import os
import sys

import pytest

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
EVAL_DIR = os.path.join(ROOT, "eval", "scoring")
sys.path.insert(0, os.path.join(ROOT, "BE"))
sys.path.insert(0, EVAL_DIR)

import app.services.scoring as scoring  # noqa: E402
import run_eval  # noqa: E402
from app.services.deepseek_client import DeepSeekAPIError  # noqa: E402

EXAMPLE = os.path.join(EVAL_DIR, "dataset", "example.synthetic.jsonl")
EXAMPLE_SCORES = os.path.join(EVAL_DIR, "dataset", "example.synthetic.scores.jsonl")
KEYS = ("understanding", "accuracy", "reasoning", "solution", "feasibility", "communication")


def make_row(**changes):
    row = {
        "id": "a1",
        "question": "What does a hash map do?",
        "category": "fundamentals",
        "role": "backend",
        "major": "technology",
        "level": "mid",
        "difficulty": "easy",
        "language": "en",
        "reference_answer": "Maps keys to values with average constant-time lookup.",
        "answer": "It stores values under keys and finds them quickly because the key is hashed into a bucket position.",
        **{f"g1_{key}": 3 for key in KEYS},
    }
    row.update(changes)
    return {key: value for key, value in row.items() if value is not None}


def write_jsonl(path, rows):
    path.write_text("\n".join(json.dumps(row, ensure_ascii=False) for row in rows), encoding="utf-8")
    return str(path)


def model_reply(score=4, flags=(), **extra):
    criteria = [{"name": name, "score": score} for name in scoring._CRITERIA_DESCRIPTORS]
    return json.dumps({"criteria": criteria, "critical_fail_flags": list(flags), **extra})


@pytest.fixture
def run(tmp_path):
    def _run(dataset, *args):
        run_eval.main(
            [str(dataset), "--cache-dir", str(tmp_path / "cache"), "--out-dir", str(tmp_path / "results"), *args]
        )
        newest = max((tmp_path / "results").glob("*.json"))
        return json.loads(newest.read_text("utf-8")), newest.with_suffix(".md").read_text("utf-8")

    return _run


@pytest.fixture
def live_model(monkeypatch):
    """Stand in for DeepSeek: the real HTTP client is never reached."""
    calls = []

    def install(reply):
        async def fake_chat(**kwargs):
            calls.append(kwargs)
            if isinstance(reply, Exception):
                raise reply
            return {"content": reply}

        monkeypatch.setattr(scoring, "_deepseek_is_enabled", lambda: True)
        monkeypatch.setattr(scoring, "create_chat_completion", fake_chat)
        return calls

    return install


# --- dataset validation ---


@pytest.mark.parametrize(
    "changes",
    [
        {"answer": None},
        {"answer": "   "},
        {"level": "principal"},
        {"language": "fr"},
        {"difficulty": "extreme"},
        {"role": "accountant"},
        {"g1_reasoning": 6},
        {"g1_reasoning": 0},
        {"g1_reasoning": 3.5},
        {"g1_reasoning": None},
        {"g1_flags": "rude"},
        {"g2_reasoning": 4},
        {"ai_score": 7},
    ],
    ids=lambda changes: "-".join(f"{key}={value}" for key, value in changes.items()),
)
def test_malformed_row_is_rejected(tmp_path, changes):
    path = write_jsonl(tmp_path / "data.jsonl", [make_row(**changes)])
    with pytest.raises(run_eval.DatasetError, match="row 1"):
        run_eval.load_dataset(path)


def test_second_grader_without_a_first_is_rejected(tmp_path):
    row = make_row(**{f"g1_{key}": None for key in KEYS}, **{f"g2_{key}": 3 for key in KEYS})
    with pytest.raises(run_eval.DatasetError, match="row 1"):
        run_eval.load_dataset(write_jsonl(tmp_path / "data.jsonl", [row]))


def test_duplicate_ids_are_rejected(tmp_path):
    path = write_jsonl(tmp_path / "data.jsonl", [make_row(), make_row()])
    with pytest.raises(run_eval.DatasetError, match="a1"):
        run_eval.load_dataset(path)


def test_broken_json_line_is_reported_with_its_row(tmp_path):
    path = tmp_path / "data.jsonl"
    path.write_text(json.dumps(make_row()) + "\n{oops\n", encoding="utf-8")
    with pytest.raises(run_eval.DatasetError, match="row 2"):
        run_eval.load_dataset(str(path))


@pytest.mark.parametrize("delimiter", [",", ";"])
def test_csv_saved_by_excel_loads_like_jsonl(tmp_path, delimiter):
    answer = 'Băm khoá, rồi tìm "bucket";\nsau đó so sánh từng khoá trong bucket để lấy đúng giá trị cần tìm.'
    row = make_row(language="vi", answer=answer, g1_flags="core_error, off_target")
    path = tmp_path / "data.csv"
    with open(path, "w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(run_eval.Row.model_fields), delimiter=delimiter)
        writer.writeheader()
        writer.writerow(row)
        writer.writerow({})  # spreadsheets leave rows of empty cells behind

    loaded = run_eval.load_dataset(str(path))

    assert loaded == run_eval.load_dataset(write_jsonl(tmp_path / "data.jsonl", [row]))
    assert loaded[0].answer == answer


def test_csv_that_is_not_utf8_is_rejected_instead_of_garbled(tmp_path):
    path = tmp_path / "data.csv"
    path.write_bytes("id,question\n1,Bạn".encode("utf-16"))
    with pytest.raises(run_eval.DatasetError, match="UTF-8"):
        run_eval.load_dataset(str(path))


# --- files that must follow the product ---


def test_schema_and_template_match_the_validator():
    with open(os.path.join(EVAL_DIR, "dataset", "schema.json"), encoding="utf-8") as handle:
        assert json.load(handle) == run_eval.Row.model_json_schema(), "run: python eval/scoring/run_eval.py --write-schema"
    with open(os.path.join(EVAL_DIR, "dataset", "template.csv"), encoding="utf-8-sig", newline="") as handle:
        assert list(csv.reader(handle)) == [list(run_eval.Row.model_fields)]


def test_criteria_keys_cover_the_product_rubric():
    assert set(run_eval.CRITERIA.values()) == set(scoring._CRITERIA_DESCRIPTORS)


def test_grading_guide_quotes_the_product_rubric_verbatim():
    with open(os.path.join(EVAL_DIR, "GRADING-GUIDE.md"), encoding="utf-8") as handle:
        guide = handle.read()
    for name, descriptor in scoring._CRITERIA_DESCRIPTORS.items():
        for text in (name, scoring._CRITERIA_NAME_VI[name], *descriptor.values()):
            assert text in guide
    rubric = scoring._format_rubric_for_prompt({}, "mid").splitlines()
    for line in rubric:
        if line[:1].isdigit() or line.startswith("- "):
            assert line in guide
    prompt = scoring._rubric_prompt("theory", "mid", "en", "technology", "backend")
    for flag in scoring._CRITICAL_FAIL_WARNINGS["en"]:
        meaning = prompt.split(f'- "{flag}": ')[1].splitlines()[0]
        assert f"| `{flag}` | {meaning} |" in guide


# --- running ---


def test_dry_run_on_the_synthetic_example(run, monkeypatch):
    async def no_network(**kwargs):
        raise AssertionError("a run with --scores-from must not call the model")

    monkeypatch.setattr(scoring, "create_chat_completion", no_network)

    result, table = run(EXAMPLE, "--scores-from", EXAMPLE_SCORES)

    assert [row["path"] for row in result["rows"]] == ["model", "model", "guard"]
    assert result["counts"] == {"model": 2, "guard": 1}
    assert result["synthetic"] is True
    assert "SYNTHETIC" in table
    for name in scoring._CRITERIA_DESCRIPTORS:
        assert f"| {name} |" in table
    assert "| Overall |" in table
    assert "Grader 1 against grader 2" in table


def test_both_sides_get_their_overall_from_the_product_formula(run, tmp_path):
    human = dict(zip((f"g1_{key}" for key in KEYS), (5, 3, 4, 2, 1, 4)))
    dataset = write_jsonl(
        tmp_path / "data.jsonl",
        [make_row(**human), make_row(id="a2", **{f"g1_{key}": 5 for key in KEYS}, g1_flags="safety_violation")],
    )
    scores = write_jsonl(
        tmp_path / "scores.jsonl",
        [
            {"id": "a1", "criteria": dict.fromkeys(KEYS, 3)},
            {"id": "a2", "criteria": dict.fromkeys(KEYS, 5), "critical_fail_flags": ["core_error"]},
        ],
    )

    result, _ = run(dataset, "--scores-from", scores)
    first, second = result["rows"]

    # theory weights at mid level: (5*15 + 3*35 + 4*25 + 2*10 + 1*5 + 4*10) / 100 = 3.45, doubled = 6.9.
    assert first["task_type"] == "theory"
    assert first["human_overall"] == 6.9
    assert first["ai_overall"] == 6.0
    # Critical-fail ceilings: 4.0 for the grader's flag, 6.0 for the model's.
    assert second["human_overall"] == 4.0
    assert second["ai_overall"] == 6.0


def test_two_graders_are_averaged(run, tmp_path):
    dataset = write_jsonl(tmp_path / "data.jsonl", [make_row(**{f"g2_{key}": 4 for key in KEYS})])
    scores = write_jsonl(tmp_path / "scores.jsonl", [{"id": "a1", "criteria": dict.fromkeys(KEYS, 3)}])

    result, _ = run(dataset, "--scores-from", scores)

    assert result["rows"][0]["human_criteria"] == dict.fromkeys(KEYS, 3.5)
    assert result["rows"][0]["human_overall"] == 7.0
    assert result["inter_grader"]["Overall"]["n"] == 1


def test_ungraded_rows_are_counted_and_never_sent_to_the_model(run, tmp_path, live_model):
    calls = live_model(model_reply())
    ungraded = make_row(id="a2", answer="Another answer that nobody has graded yet but is long enough to be scored by it.")
    ungraded = {key: value for key, value in ungraded.items() if not key.startswith("g1_")}

    result, _ = run(write_jsonl(tmp_path / "data.jsonl", [make_row(), ungraded]), "--call-llm")

    assert len(calls) == 1
    assert result["ungraded"] == 1
    assert [row["id"] for row in result["rows"]] == ["a1"]


def test_live_replies_are_cached_so_a_rerun_makes_no_call(run, tmp_path, live_model):
    calls = live_model(model_reply(4, question_type="coding"))
    dataset = write_jsonl(tmp_path / "data.jsonl", [make_row()])

    first, _ = run(dataset, "--call-llm")
    again, _ = run(dataset)

    assert len(calls) == 1
    assert first["rows"] == again["rows"]
    assert first["rows"][0]["ai_criteria"] == dict.fromkeys(KEYS, 4.0)
    assert first["rows"][0]["ai_overall"] == 8.0
    # The product weighs by its own type; the model's echo is recorded so that a mismatch is visible.
    assert (first["rows"][0]["task_type"], first["rows"][0]["model_task_type"]) == ("theory", "coding")
    assert scoring.create_chat_completion.__name__ == "fake_chat"  # the product module is restored


def test_failed_call_is_excluded_not_reported_as_an_ai_score(run, tmp_path, live_model):
    live_model(DeepSeekAPIError("HTTP 500"))
    dataset = write_jsonl(tmp_path / "data.jsonl", [make_row()])

    result, table = run(dataset, "--call-llm")

    assert result["rows"][0]["path"] == "failed"
    assert result["rows"][0]["ai_overall"] is None
    assert "HTTP 500" in result["rows"][0]["error"]
    assert result["ai_vs_human"]["Overall"]["n"] == 0
    assert "excluded" in table
    assert not list((tmp_path / "cache").glob("*.json"))


@pytest.mark.parametrize("reply", ["not json", model_reply(7), model_reply("n/a")], ids=["not-json", "off-scale", "no-score"])
def test_unusable_model_reply_is_excluded_too(run, tmp_path, live_model, reply):
    live_model(reply)
    result, _ = run(write_jsonl(tmp_path / "data.jsonl", [make_row()]), "--call-llm")
    assert result["rows"][0]["path"] == "failed"


def test_without_a_flag_nothing_is_called(tmp_path, live_model, run):
    calls = live_model(model_reply())
    with pytest.raises(SystemExit, match="--call-llm"):
        run(write_jsonl(tmp_path / "data.jsonl", [make_row()]))
    assert calls == []
    assert not (tmp_path / "results").exists()


def test_call_llm_without_a_key_stops_before_scoring(tmp_path, monkeypatch, run):
    monkeypatch.setattr(scoring, "_deepseek_is_enabled", lambda: False)
    with pytest.raises(SystemExit, match="DEEPSEEK_API_KEY"):
        run(write_jsonl(tmp_path / "data.jsonl", [make_row()]), "--call-llm")
    assert not (tmp_path / "results").exists()


def test_scores_file_must_cover_every_graded_row(tmp_path, run):
    scores = write_jsonl(tmp_path / "scores.jsonl", [{"id": "other", "criteria": {}}])
    with pytest.raises(SystemExit, match="a1"):
        run(write_jsonl(tmp_path / "data.jsonl", [make_row()]), "--scores-from", scores)


def test_result_file_holds_no_candidate_text(run):
    result, table = run(EXAMPLE, "--scores-from", EXAMPLE_SCORES)
    for row in run_eval.load_dataset(EXAMPLE):
        assert row.answer not in json.dumps(result, ensure_ascii=False)
        assert row.answer not in table


def test_collected_but_ungraded_dataset_reports_its_coverage(tmp_path, run):
    # "economies of scale" files this question under system design: the collector has to see that.
    row = make_row(question="What are economies of scale?", **{f"g1_{key}": None for key in KEYS})
    with pytest.raises(SystemExit, match=r"none is graded(.|\n)*\| system_design \| mid \| en \| 1 \|"):
        run(write_jsonl(tmp_path / "data.jsonl", [row]))


def test_product_fallback_after_a_readable_reply_is_excluded(run, tmp_path, live_model, monkeypatch):
    real_format = scoring._format_feedback

    def breaks_on_the_model_reply(result, plan_tier="pro"):
        if "critical_fail_flags" in result:  # the heuristic result has none
            raise TypeError("cannot format")
        return real_format(result, plan_tier)

    live_model(model_reply())
    monkeypatch.setattr(scoring, "_format_feedback", breaks_on_the_model_reply)

    result, _ = run(write_jsonl(tmp_path / "data.jsonl", [make_row()]), "--call-llm")

    assert result["rows"][0]["path"] == "failed"
    assert result["rows"][0]["ai_overall"] is None


@pytest.mark.parametrize("score, odd", [(4, 0), (3.5, 1)])
def test_model_scores_between_whole_numbers_are_kept_and_counted(run, tmp_path, live_model, score, odd):
    live_model(model_reply(score))
    result, table = run(write_jsonl(tmp_path / "data.jsonl", [make_row()]), "--call-llm")
    assert result["rows"][0]["path"] == "model"
    assert result["off_rubric"] == odd
    assert f"not a whole number from 1 to 5: {odd}." in table
