"""Compare Invera's AI scores with human grades. Usage and how to read the table: README.md in this folder."""

from __future__ import annotations

import argparse
import asyncio
import csv
import hashlib
import io
import json
import re
import statistics
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Annotated, Literal
from unittest import mock

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "BE"))

from pydantic import BaseModel, ConfigDict, Field, ValidationError, create_model, model_validator  # noqa: E402

import app.services.scoring as scoring  # noqa: E402
from app.core.question_bank import QUESTION_BANK_ROLES, VALID_LEVELS  # noqa: E402
from app.services.deepseek_client import close_deepseek_client  # noqa: E402

from agreement import (  # noqa: E402
    bootstrap_ci,
    exact_agreement,
    mean_absolute_error,
    quadratic_weighted_kappa,
    spearman,
    within_one,
)

CRITERIA = {
    key: scoring._normalize_criterion_name(key)
    for key in ("understanding", "accuracy", "reasoning", "solution", "feasibility", "communication")
}
GRADERS = ("g1", "g2")
FLAGS = tuple(scoring._CRITICAL_FAIL_WARNINGS["en"])
STATS = {
    "within_1": within_one,
    "exact": exact_agreement,
    "mae": mean_absolute_error,
    "spearman": spearman,
    "qwk": quadratic_weighted_kappa,
}
GUARD_LINE = "Overall, answers stopped by the weak-answer guard"


class DatasetError(ValueError):
    pass


class MissingScore(BaseException):
    """Not an Exception, so score_answer cannot swallow it into its keyword fallback."""


# --- dataset ---

Text = Annotated[str, Field(min_length=1)]


class _Answer(BaseModel):
    """One interview answer. A grader fills all six scores (1-5) or none; an answer without grades is skipped."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    id: Text
    synthetic: bool = False
    question: Text
    category: Text
    role: Text
    major: Literal[tuple(QUESTION_BANK_ROLES)]
    level: Literal[VALID_LEVELS]
    difficulty: Literal["easy", "medium", "hard"]
    language: Literal["en", "vi"]
    reference_answer: Text
    answer: Text
    notes: str = ""

    @model_validator(mode="after")
    def _check(self):
        if self.role not in QUESTION_BANK_ROLES[self.major]:
            raise ValueError(f"role {self.role!r} does not exist for major {self.major!r}")
        for grader in GRADERS:
            filled = sum(getattr(self, f"{grader}_{key}") is not None for key in CRITERIA)
            if filled not in (0, len(CRITERIA)):
                raise ValueError(f"{grader} scored {filled} of {len(CRITERIA)} criteria")
            if unknown := set(self.flags(grader)) - set(FLAGS):
                raise ValueError(f"{grader}_flags has unknown flags {sorted(unknown)}; allowed: {FLAGS}")
            if self.flags(grader) and not filled:
                raise ValueError(f"{grader}_flags is set but {grader} has no scores")
        if "g2" in self.graders() and "g1" not in self.graders():
            raise ValueError("g2 has scores but g1 does not")
        return self

    def flags(self, grader: str) -> list[str]:
        return re.findall(r"[^\s,;|]+", getattr(self, f"{grader}_flags"))

    def graders(self) -> list[str]:
        return [grader for grader in GRADERS if getattr(self, f"{grader}_understanding") is not None]


_Score = Annotated[int, Field(ge=1, le=5)] | None
_grade_fields = {}
for _grader in GRADERS:
    _grade_fields |= {f"{_grader}_{key}": (_Score, None) for key in CRITERIA}
    _grade_fields[f"{_grader}_flags"] = (str, "")
Row = create_model("Row", __base__=_Answer, __doc__=_Answer.__doc__, **_grade_fields)


def _read_records(path: str) -> list[dict]:
    """JSONL, or CSV as a spreadsheet saves it."""
    try:
        text = Path(path).read_bytes().decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise DatasetError(f"{path} is not UTF-8. In Excel, save it as 'CSV UTF-8'.") from exc

    if path.lower().endswith(".csv"):
        header = text.split("\n", 1)[0]
        # Excel writes ';' where the decimal separator is a comma, as in Vietnam.
        delimiter = ";" if header.count(";") > header.count(",") else ","
        cells = csv.DictReader(io.StringIO(text, newline=""), delimiter=delimiter, restkey="(cells past the last column)")
        records = [{key: value for key, value in row.items() if value not in ("", None)} for row in cells]
        return [record for record in records if record]

    records = []
    for number, line in enumerate((line for line in text.split("\n") if line.strip()), 1):
        try:
            records.append(json.loads(line))
        except json.JSONDecodeError as exc:
            raise DatasetError(f"{path}, row {number}: {exc}") from exc
    return records


def load_dataset(path: str) -> list[Row]:
    rows = []
    for number, record in enumerate(_read_records(path), 1):
        try:
            rows.append(Row.model_validate(record))
        except ValidationError as exc:
            problems = "; ".join(f"{'.'.join(map(str, e['loc'])) or 'row'}: {e['msg']}" for e in exc.errors())
            raise DatasetError(f"{path}, row {number}: {problems}") from exc
    if repeated := [name for name, count in Counter(row.id for row in rows).items() if count > 1]:
        raise DatasetError(f"{path}: duplicate ids {repeated}")
    return rows


# --- scoring, always through the product's own functions ---


def _request(row: Row) -> scoring.ScoringRequest:
    return scoring.ScoringRequest(
        answer_text=row.answer,
        ideal_answer=row.reference_answer,
        question_text=row.question,
        role=row.role,
        level=row.level,
        category=row.category,
        difficulty=row.difficulty,
        major=row.major,
        preferred_language=row.language,
        force_language=True,  # what the API does when the client sends a language
    )


def _task_type(row: Row) -> str:
    return scoring._detect_task_type(row.category, scoring.sanitize_user_text(row.question), row.role, row.major)


def _reply_json(criteria: dict[str, float], flags: list[str], task_type: str) -> str:
    """Scores in the shape the model replies with, so the product computes their overall."""
    return json.dumps(
        {
            "question_type": task_type,
            "criteria": [{"name": CRITERIA[key], "score": value} for key, value in criteria.items()],
            "critical_fail_flags": flags,
        }
    )


def _human_scores(row: Row, grader: str) -> dict[str, float]:
    criteria = {key: getattr(row, f"{grader}_{key}") for key in CRITERIA}
    reply = _reply_json(criteria, row.flags(grader), _task_type(row))
    return {**criteria, "overall": scoring._normalize_model_response(reply, _request(row))["score"]}


async def _ai_scores(row: Row, get_reply) -> dict:
    """Run score_answer and record what it drops: criterion scores, flags, and whether the model was used at all."""
    trace = {}
    real_normalize = scoring._normalize_model_response

    async def chat(**kwargs):
        trace["asked_model"] = True
        try:
            return {"content": await get_reply(row, kwargs)}
        except Exception as exc:
            trace["error"] = exc  # score_answer swallows it and falls back to keyword heuristics
            raise

    def normalize(content, request):
        try:
            trace["reply"] = real_normalize(content, request)
        except Exception as exc:
            trace["error"] = exc
            raise
        return trace["reply"]

    with mock.patch.multiple(
        scoring,
        create_chat_completion=chat,
        _normalize_model_response=normalize,
        _deepseek_is_enabled=lambda: True,
    ):
        overall, _feedback = await scoring.score_answer(_request(row))

    result = {"path": "guard", "ai_overall": overall, "ai_criteria": {}, "ai_flags": [], "model_task_type": None, "error": None}
    reply = trace.get("reply")
    if reply and reply["score"] == overall:
        by_name = {item["name"]: item["score"] for item in reply["criteria"] if item["score"] != "N/A"}
        result |= {
            "path": "model",
            "ai_criteria": {key: by_name[name] for key, name in CRITERIA.items() if name in by_name},
            "ai_flags": reply["critical_fail_flags"],
            "model_task_type": reply["question_type"],
        }
    elif "asked_model" in trace:
        error = trace.get("error")
        reason = f"{type(error).__name__}: {error}" if error else "the product fell back after reading the reply, see its log"
        result |= {"path": "failed", "ai_overall": None, "error": reason}
    return result


def _replies_from_file(path: str):
    scores = {record["id"]: record for record in _read_records(path)}

    async def get_reply(row, _kwargs):
        if row.id not in scores:
            raise MissingScore(row.id)
        record = scores[row.id]
        return _reply_json(record["criteria"], record.get("critical_fail_flags", []), _task_type(row))

    return get_reply


def _replies_from_cache(cache_dir: Path, call_llm: bool):
    real_chat = scoring.create_chat_completion

    async def get_reply(row, kwargs):
        # The whole request is the key, so a changed rubric, prompt or model never reuses an old reply.
        key = {"model": scoring.settings.deepseek_model, **kwargs}
        key.pop("timeout_seconds", None)
        cached = cache_dir / f"{hashlib.sha256(json.dumps(key, sort_keys=True).encode()).hexdigest()}.json"
        if cached.exists():
            return json.loads(cached.read_text("utf-8"))["content"]
        if not call_llm:
            raise MissingScore(row.id)
        content = (await real_chat(**kwargs))["content"]
        cache_dir.mkdir(parents=True, exist_ok=True)
        cached.write_text(json.dumps({"id": row.id, "model": key["model"], "content": content}), "utf-8")
        return content

    return get_reply


async def _score_all(rows: list[Row], get_reply) -> list[dict]:
    results, missing = [], []
    try:
        for row in rows:
            try:
                ai = await _ai_scores(row, get_reply)
            except MissingScore:
                missing.append(row.id)
                continue
            graders = [_human_scores(row, grader) for grader in row.graders()]
            human = {key: statistics.fmean(grader[key] for grader in graders) for key in graders[0]}
            results.append(
                {
                    "id": row.id,
                    "language": row.language,
                    "level": row.level,
                    "task_type": _task_type(row),
                    **ai,
                    "human_overall": human.pop("overall"),
                    "human_criteria": human,
                    "graders": graders,
                }
            )
    finally:
        await close_deepseek_client()
    if missing:
        raise MissingScore(", ".join(missing))
    return results


# --- report ---


def _measure(pairs: list[tuple[float, float]]) -> dict:
    a, b = [x for x, _ in pairs], [y for _, y in pairs]
    return {"n": len(pairs)} | {
        name: {"value": stat(a, b), "ci95": bootstrap_ci(stat, a, b)} for name, stat in STATS.items()
    }


def _ai_vs_human(results: list[dict]) -> dict:
    scored = [row for row in results if row["path"] == "model"]
    table = {
        name: _measure(
            [(row["ai_criteria"][key], row["human_criteria"][key]) for row in scored if key in row["ai_criteria"]]
        )
        for key, name in CRITERIA.items()
    }
    table["Overall"] = _measure([(row["ai_overall"], row["human_overall"]) for row in scored])
    if guarded := [(row["ai_overall"], row["human_overall"]) for row in results if row["path"] == "guard"]:
        table[GUARD_LINE] = _measure(guarded)
    return table


def _inter_grader(results: list[dict]) -> dict:
    pairs = [row["graders"] for row in results if len(row["graders"]) == 2]
    if not pairs:
        return {}
    columns = {**CRITERIA, "overall": "Overall"}
    return {name: _measure([(first[key], second[key]) for first, second in pairs]) for key, name in columns.items()}


def _cell(stat: dict, percent: bool) -> str:
    def show(value):
        return f"{value:.0%}" if percent else f"{value:.2f}"

    if stat["value"] is None:
        return "n/a"
    interval = f" [{show(stat['ci95'][0])}, {show(stat['ci95'][1])}]" if stat["ci95"] else ""
    return show(stat["value"]) + interval


def _table(measures: dict) -> list[str]:
    lines = [
        "| Score | Scale | n | Within 1 point | Exact | Mean abs. error | Spearman | Weighted kappa |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for name, row in measures.items():
        scale = "0-10" if name.startswith("Overall") else "1-5"
        cells = [_cell(row[stat], percent=stat in ("within_1", "exact")) for stat in STATS]
        lines.append(f"| {name} | {scale} | {row['n']} | " + " | ".join(cells) + " |")
    return lines


def _coverage(cells) -> list[str]:
    lines = ["| Question type | Level | Language | Answers |", "|---|---|---|---|"]
    return lines + [f"| {' | '.join(cell)} | {count} |" for cell, count in sorted(Counter(cells).items())]


def _markdown(report: dict) -> str:
    counts = report["counts"]
    lines = [f"# Scoring evaluation, {report['generated_at']}", ""]
    if report["synthetic"]:
        lines += ["**SYNTHETIC DATA: this run only exercises the harness. It says nothing about scoring quality.**", ""]
    lines += [
        f"Dataset `{report['dataset']}` (sha256 `{report['dataset_sha256'][:12]}`), AI scores from {report['source']}, "
        f"`scoring.py` sha256 `{report['scoring_sha256'][:12]}`.",
        f"Scored by the model: {counts.get('model', 0)}. Stopped by the weak-answer guard: {counts.get('guard', 0)}. "
        f"No usable model reply, excluded: {counts.get('failed', 0)}. Not graded yet, skipped: {report['ungraded']}.",
        f"Kept although the model left out a criterion or gave a score that is not a whole number from 1 to 5: {report['off_rubric']}.",
        "",
        "## AI against human",
        "",
        *_table(report["ai_vs_human"]),
        "",
        "Square brackets hold 95% bootstrap intervals.",
    ]
    if report["inter_grader"]:
        lines += ["", "## Grader 1 against grader 2", "", *_table(report["inter_grader"])]
    coverage = _coverage((row["task_type"], row["level"], row["language"]) for row in report["rows"])
    lines += ["", "## Coverage", "", *coverage]
    return "\n".join(lines) + "\n"


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset", nargs="?", help="JSONL or CSV file, see dataset/schema.json")
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--call-llm", action="store_true", help="call DeepSeek for answers without a cached reply (costs money)")
    source.add_argument("--scores-from", metavar="FILE", help="dry run: take the AI criterion scores from this JSONL file")
    parser.add_argument("--cache-dir", type=Path, default=HERE / "cache")
    parser.add_argument("--out-dir", type=Path, default=HERE / "results")
    parser.add_argument("--write-schema", action="store_true", help="regenerate dataset/schema.json and template.csv")
    args = parser.parse_args(argv)

    if args.write_schema:
        schema = json.dumps(Row.model_json_schema(), indent=2, ensure_ascii=False) + "\n"
        (HERE / "dataset" / "schema.json").write_text(schema, "utf-8", newline="\n")
        (HERE / "dataset" / "template.csv").write_text(",".join(Row.model_fields) + "\n", "utf-8-sig", newline="\n")
        return
    if not args.dataset:
        parser.error("a dataset file is required")

    try:
        rows = load_dataset(args.dataset)
    except (DatasetError, OSError) as exc:
        raise SystemExit(f"Dataset rejected: {exc}") from exc
    graded = [row for row in rows if row.graders()]
    if not graded:
        coverage = "\n".join(_coverage((_task_type(row), row.level, row.language) for row in rows))
        raise SystemExit(f"{args.dataset}: {len(rows)} valid answers, none is graded yet.\n\n{coverage}")
    if args.call_llm and not scoring._deepseek_is_enabled():
        raise SystemExit("--call-llm needs DEEPSEEK_ENABLED=true and DEEPSEEK_API_KEY in your environment.")

    if args.scores_from:
        source_name, get_reply = f"file `{Path(args.scores_from).name}`", _replies_from_file(args.scores_from)
    else:
        source_name = f"`{scoring.settings.deepseek_model}`"
        get_reply = _replies_from_cache(args.cache_dir, args.call_llm)
    try:
        results = asyncio.run(_score_all(graded, get_reply))
    except MissingScore as exc:
        hint = f"Add them to {args.scores_from}." if args.scores_from else "Pass --call-llm to ask the model (costs money)."
        raise SystemExit(f"No AI score for: {exc}. {hint}") from exc

    now = datetime.now(timezone.utc)
    report = {
        "generated_at": now.isoformat(timespec="seconds"),
        "dataset": Path(args.dataset).name,
        "dataset_sha256": hashlib.sha256(Path(args.dataset).read_bytes()).hexdigest(),
        "scoring_sha256": hashlib.sha256(Path(scoring.__file__).read_text("utf-8").encode()).hexdigest(),
        "source": source_name,
        "synthetic": any(row.synthetic for row in graded),
        "counts": Counter(row["path"] for row in results),
        "ungraded": len(rows) - len(graded),
        "off_rubric": sum(
            row["path"] == "model" and not all(row["ai_criteria"].get(key) in range(1, 6) for key in CRITERIA)
            for row in results
        ),
        "ai_vs_human": _ai_vs_human(results),
        "inter_grader": _inter_grader(results),
        "rows": results,
    }
    args.out_dir.mkdir(parents=True, exist_ok=True)
    target = args.out_dir / f"{now:%Y%m%dT%H%M%S%fZ}.json"
    target.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", "utf-8")
    table = _markdown(report)
    target.with_suffix(".md").write_text(table, "utf-8")
    sys.stdout.reconfigure(encoding="utf-8")
    print(table)
    for row in results:
        if row["error"]:
            print(f"{row['id']}: {row['error']}", file=sys.stderr)
    print(f"Written to {target} and {target.with_suffix('.md').name}")


if __name__ == "__main__":
    main()
