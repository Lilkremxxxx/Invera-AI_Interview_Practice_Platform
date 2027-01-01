"""In-memory stand-in for the tables the answer queue uses. The real SQL is checked by tests/smoke/queue_postgres.sh."""
import contextlib
import json
import re
import time
import uuid
from datetime import datetime, timezone


class FakeQueueDb:
    """Acts as pool and connection at once."""

    def __init__(self):
        self.answers = {}
        self.jobs = {}
        self.follow_ups = {}  # when each was generated
        self.follow_up_rows = {}
        self.fail_enqueue = False

    def add_answer(self, **values):
        answer_id = uuid.uuid4()
        self.answers[answer_id] = {
            "id": answer_id, "session_id": uuid.uuid4(), "question_id": 1, "answer_text": "Đang xử lý...",
            "score": 0.0, "score_source": None, "feedback": "PENDING", "telemetry_data": None, "submitted_at": time.time(), **values,
        }
        return answer_id

    def add_job(self, kind="voice", *, answer=None, **values):
        answer_id = self.add_answer(**(answer or {}))
        self.jobs[answer_id] = {
            "answer_id": answer_id, "kind": kind, "payload": json.dumps({"feedback_language": "vi", "force_feedback_language": True}), "dedupe_key": "k",
            "status": "queued", "attempts": 0, "available_at": time.time(), "run_id": None,
            "created_at": datetime.now(timezone.utc), **values,
        }
        return answer_id

    @contextlib.asynccontextmanager
    async def acquire(self):
        yield self

    @contextlib.asynccontextmanager
    async def transaction(self):
        answers, jobs = ({k: dict(v) for k, v in table.items()} for table in (self.answers, self.jobs))
        try:
            yield
        except BaseException:
            self.answers, self.jobs = answers, jobs
            raise

    @staticmethod
    def _fixed_source(query):
        """What the statement itself sets: {} when it does not mention the column."""
        found = re.search(r"score_source = (?:NULL|'(\w+)')", query)
        return {"score_source": found[1]} if found else {}

    def _owned(self, answer_id, run_id):
        job = self.jobs.get(answer_id)
        return job if job and run_id is not None and job["run_id"] == run_id else None

    async def fetchrow(self, query, *args):
        if "SKIP LOCKED" in query:
            kinds, lease = args
            due = [
                job for job in self.jobs.values()
                if job["kind"] in kinds and job["status"] in ("queued", "running") and job["available_at"] <= time.time()
            ]
            if not due:
                return None
            job = min(due, key=lambda item: item["available_at"])
            job.update(status="running", attempts=job["attempts"] + 1, run_id=uuid.uuid4(), available_at=time.time() + lease)
            return dict(job)
        if "FROM jobs" in query:
            job = self.jobs.get(args[0])
            return {**job, "audio_file": json.loads(job["payload"]).get("audio_file")} if job else None
        if "INSERT INTO interview_follow_ups" in query:
            self.follow_ups[args[1]] = time.time()
            new = {
                "answer_text": "", "score": 0.0, "score_source": None, "feedback": "", "telemetry_data": None, "answered_at": None
            }
            row = self.follow_up_rows.setdefault(args[1], dict(new))
            # On a conflict only the columns the statement names change; what they become is checked on real PostgreSQL.
            named = query.split("DO UPDATE")[1].split("RETURNING")[0]
            row.update({column: value for column, value in new.items() if re.search(rf"\b{column} = ", named)})
            row["question_text"] = args[3]
            return {"parent_answer_id": args[1]}
        if "FROM sessions" in query:
            return {"id": args[0], "status": "IN_PROGRESS", "language": "vi", "major": None, "role": "backend", "level": "junior"}
        if "FROM questions q" in query:
            return {
                "text": "Q", "text_en": "Q", "text_vi": "Q", "category": "C", "category_en": "C", "category_vi": "C",
                "difficulty": "easy", "ideal_answer": "A", "ideal_answer_en": "A", "ideal_answer_vi": "A",
                "role": "backend", "level": "junior", "major": None,
                "plan_tier": "pro", "plan_status": "active", "resume_text": None,
            }
        if "UPDATE answers" in query:
            answer_id, text, telemetry, kind = args
            answer = self.answers[answer_id]
            answer.update(answer_text=text, score=0.0, feedback="PENDING", submitted_at=time.time(), **self._fixed_source(query))
            if kind != "voice":
                answer["telemetry_data"] = telemetry
            return dict(answer)
        if "FROM answers" in query and "question_id = $2" in query:
            return next((dict(a) for a in self.answers.values() if (a["session_id"], a["question_id"]) == args), None)
        if "FROM answers" in query:
            return dict(self.answers[args[0]]) if args[0] in self.answers else None
        raise AssertionError(f"unexpected query: {query}")

    async def fetchval(self, query, *args):
        if "INSERT INTO answers" in query:
            return self.add_answer(session_id=args[0], question_id=args[1], answer_text="", feedback="")
        if "INSERT INTO jobs" in query:
            if self.fail_enqueue:
                raise RuntimeError("database went away")
            answer_id, kind, payload, dedupe_key = args
            old = self.jobs.get(answer_id)
            if old and old["status"] in ("queued", "running") and old["dedupe_key"] == dedupe_key:
                return None
            self.jobs[answer_id] = {
                "answer_id": answer_id, "kind": kind, "payload": payload, "dedupe_key": dedupe_key,
                "status": "queued", "attempts": 0, "available_at": time.time(), "run_id": None,
                "created_at": datetime.now(timezone.utc),
            }
            return True
        if "COUNT(*)" in query and "FROM jobs" in query:
            kinds, since = args
            return sum(
                j["kind"] in kinds and j["created_at"] >= since and (j["status"], j["attempts"]) in (("queued", 0), ("running", 1))
                for j in self.jobs.values()
            )
        if "UPDATE jobs" in query:
            job = self._owned(*args[:2])
            if job is None:
                return None
            job.update(status=args[2], run_id=None)
            return True
        if "FROM jobs" in query and "run_id = $2" in query:
            return True if self._owned(*args) else None
        if "FROM interview_follow_ups" in query:
            return True if self.follow_ups.get(args[0], 0) >= args[1] else None
        raise AssertionError(f"unexpected query: {query}")

    async def fetch(self, query, *args):
        if "FROM jobs" in query:
            files = (json.loads(j["payload"]).get("audio_file") for j in self.jobs.values() if j["status"] in ("queued", "running"))
            return [{"audio_file": name} for name in files if name]
        raise AssertionError(f"unexpected query: {query}")

    async def execute(self, query, *args):
        if "FOR UPDATE" in query or "FOR NO KEY UPDATE" in query:
            return
        if "UPDATE jobs" in query and "'queued'" in query:
            job = self._owned(*args[:2])
            if job:
                job.update(status="queued", run_id=None, available_at=time.time() + args[2], attempts=job["attempts"] - args[3])
            return
        if "UPDATE jobs" in query:
            job = self._owned(*args[:2])
            if job:
                job["available_at"] = time.time() + args[2]
            return
        if "feedback = 'PENDING'" in query:
            answer = self.answers[args[1]]
            if answer["feedback"] == "PENDING":
                answer.update(feedback=args[0], score=0.0, **self._fixed_source(query))
            return
        if "DELETE FROM interview_follow_ups" in query:
            self.follow_ups.pop(args[0], None)
            self.follow_up_rows.pop(args[0], None)
            return
        if "COALESCE" in query:
            text, score, feedback, telemetry, answer_id, *source = args
            answer = self.answers[answer_id]
            answer.update(answer_text=text, score=score, feedback=feedback, submitted_at=time.time())
            if source:
                [answer["score_source"]] = source
            answer["telemetry_data"] = telemetry or answer["telemetry_data"]
            return
        raise AssertionError(f"unexpected query: {query}")
