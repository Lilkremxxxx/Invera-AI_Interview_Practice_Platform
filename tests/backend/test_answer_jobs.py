import asyncio
import dataclasses
import json
import os
import subprocess
import sys
import time
import uuid
from datetime import datetime, timedelta, timezone

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "BE"))

from app.api.endpoints import sessions
from app.api.endpoints.auth import get_current_user
from app.db.session import get_db
from app.schemas.user import UserOut
from app.services import job_queue
from app.services.scoring import ScoredAnswer
from fake_queue_db import FakeQueueDb

USER = UserOut(
    id=uuid.uuid4(), email="candidate@example.com", created_at="2026-05-05T00:00:00Z", full_name="Candidate", is_admin=False
)
SESSION_ID = uuid.uuid4()
UPSERT_FOLLOW_UP = sessions._upsert_follow_up_question  # the services fixture replaces it


@pytest.fixture(autouse=True)
def storage(monkeypatch, tmp_path):
    # A semaphore belongs to the event loop it was first awaited in, and every test has its own loop.
    monkeypatch.setattr(sessions, "STT_SEMAPHORE", asyncio.Semaphore(1), raising=False)
    monkeypatch.setattr(sessions, "SCORING_SEMAPHORE", asyncio.Semaphore(3))
    monkeypatch.setattr(sessions, "_stt_upload_times", {})
    monkeypatch.setattr(job_queue, "settings", dataclasses.replace(job_queue.settings, project_root=tmp_path))


@pytest.fixture
def db():
    return FakeQueueDb()


@pytest.fixture
def client(db):
    app = FastAPI()
    app.include_router(sessions.router, prefix="/api/sessions")
    app.dependency_overrides[get_current_user] = lambda: USER
    app.dependency_overrides[get_db] = lambda: db
    return TestClient(app, raise_server_exceptions=False)


def _post_voice(client, content=b"recording"):
    return client.post(
        f"/api/sessions/{SESSION_ID}/stt",
        files={"audio": ("my name.webm", content, "audio/webm")},
        data={"language": "vi", "question_id": "1"},
    )


def _post_text(client, text="I built a payment service"):
    return client.post(
        f"/api/sessions/{SESSION_ID}/answers",
        json={"question_id": 1, "answer_text": text, "telemetry_data": {"gazeRatio": 0.8}},
    )


def _stored_files():
    root = job_queue.audio_dir()
    return sorted(path.relative_to(root).as_posix() for path in root.rglob("*") if path.is_file())


def test_voice_answer_is_queued_with_a_small_payload(client, db):
    response = _post_voice(client)

    assert (response.status_code, response.json()) == (200, {"text": "Đang xử lý..."})
    [job], [answer] = db.jobs.values(), db.answers.values()
    payload = json.loads(job["payload"])
    assert (job["kind"], job["status"]) == ("voice", "queued")
    assert payload == {
        "language": "vi", "feedback_language": "vi", "force_feedback_language": True, "audio_file": payload["audio_file"]
    }
    assert _stored_files() == [payload["audio_file"]]
    assert job_queue.audio_path(payload["audio_file"]).read_bytes() == b"recording"
    assert (answer["feedback"], answer["answer_text"]) == ("PENDING", "Đang xử lý...")


def test_video_answer_keeps_its_telemetry_on_the_answer(client, db):
    response = client.post(
        f"/api/sessions/{SESSION_ID}/answer-video",
        files={"video": ("answer.webm", b"recording", "video/webm")},
        data={"telemetry_data": '{"gazeRatio":0.8}', "question_id": "1"},
    )

    assert (response.status_code, response.json()) == (200, {"text": "Đang xử lý..."})
    [job], [answer] = db.jobs.values(), db.answers.values()
    assert job["kind"] == "video" and "gazeRatio" not in job["payload"]
    assert answer["telemetry_data"] == '{"gazeRatio":0.8}'


def test_text_answer_is_queued_without_its_text(client, db):
    response = _post_text(client)

    [job], [answer] = db.jobs.values(), db.answers.values()
    assert response.status_code == 200
    body = response.json()
    assert (body["id"], body["feedback"], body["score"]) == (str(answer["id"]), "PENDING", 0)
    assert body["answer_text"] == "I built a payment service"
    assert job["kind"] == "text" and "payment" not in job["payload"]


@pytest.mark.parametrize("post", [_post_voice, _post_text])
def test_the_same_submission_twice_gives_one_job(client, db, post):
    first = post(client)
    [job] = db.jobs.values()
    job.update(status="running", attempts=1, run_id=uuid.uuid4())
    # The first run has just stored its score: the repeat must not put the answer back to PENDING.
    [answer] = db.answers.values()
    answer.update(feedback="Good", score=7.0)
    files = _stored_files()

    second = post(client)

    assert (first.status_code, second.status_code) == (200, 200)
    assert len(db.jobs) == len(db.answers) == 1
    assert list(db.jobs.values()) == [job]
    assert answer["feedback"] == "Good"
    assert _stored_files() == files


def test_a_new_recording_replaces_the_job_that_is_still_active(client, db):
    _post_voice(client, b"first take")
    _post_voice(client, b"second take")

    [job], [answer] = db.jobs.values(), db.answers.values()
    assert _stored_files() == [json.loads(job["payload"])["audio_file"]]
    assert job_queue.audio_path(_stored_files()[0]).read_bytes() == b"second take"
    assert (job["status"], job["attempts"], answer["feedback"]) == ("queued", 0, "PENDING")


def test_resubmitting_after_the_job_is_done_runs_it_again(client, db):
    _post_text(client)
    next(iter(db.jobs.values())).update(status="done")

    assert _post_text(client).json()["feedback"] == "PENDING"
    assert [job["status"] for job in db.jobs.values()] == ["queued"]


def test_a_failed_enqueue_leaves_neither_a_file_nor_a_pending_answer(client, db):
    db.fail_enqueue = True

    assert _post_voice(client).status_code == 500
    assert _stored_files() == []
    assert db.answers == {}


def _run(db, answer_id):
    async def main():
        kinds = [db.jobs[answer_id]["kind"]]
        job = await job_queue.claim(db, kinds)
        await sessions.run_answer_job(db, job)

    asyncio.run(main())


@pytest.fixture
def services(monkeypatch):
    calls = {"stt": 0, "score": [], "follow_up": 0}

    def transcribe(*, audio_bytes, original_filename, language):
        calls["stt"] += 1
        return f"transcript of {audio_bytes.decode()}"

    async def cleanup(*, transcript, **kwargs):
        return transcript

    async def score(request):
        calls["score"].append(request)
        return ScoredAnswer(8.0, "Good", [], "model")

    async def follow_up(*, db, answer_id, **kwargs):
        calls["follow_up"] += 1
        db.follow_ups[answer_id] = time.time()

    monkeypatch.setattr(sessions, "transcribe_audio_bytes", transcribe)
    monkeypatch.setattr(sessions, "_cleanup_transcript_for_question", cleanup)
    monkeypatch.setattr(sessions, "score_answer", score)
    monkeypatch.setattr(sessions, "_upsert_follow_up_question", follow_up)
    return calls


def _add_recording(db, kind="voice", **values):
    name = job_queue.save_audio("user-1", b"audio", "answer.webm")
    payload = {"language": "vi", "feedback_language": "vi", "force_feedback_language": True, "audio_file": name}
    return db.add_job(kind, payload=json.dumps(payload), **values)


def test_a_recording_is_transcribed_scored_and_gets_a_follow_up(db, services):
    telemetry = json.dumps({"recordingDurationSec": 60, "speakingPace": 1})
    answer_id = _add_recording(db, "video", answer={"telemetry_data": telemetry})

    _run(db, answer_id)

    answer = db.answers[answer_id]
    assert (answer["answer_text"], answer["score"], answer["feedback"]) == ("transcript of audio", 8.0, "Good")
    assert json.loads(answer["telemetry_data"])["speakingPace"] == 3
    assert services["score"][0].plan_tier == "pro" and services["score"][0].telemetry_data["speakingPace"] == 3
    assert services["follow_up"] == 1


@pytest.mark.parametrize(
    "transcript, fillers",
    [("Kiểu như em làm web", 1), ("kiểu em làm web", 1), ("ừm, kiểu như vậy, dạ", 3), ("You know, you know, it works", 2)],
)
def test_a_filler_phrase_is_not_counted_twice(db, services, monkeypatch, transcript, fillers):
    monkeypatch.setattr(sessions, "transcribe_audio_bytes", lambda **kwargs: transcript)
    answer_id = _add_recording(db, "video", answer={"telemetry_data": '{"fillerWordsCount": 0}'})

    _run(db, answer_id)

    assert json.loads(db.answers[answer_id]["telemetry_data"])["fillerWordsCount"] == fillers


@pytest.mark.parametrize(
    "duration, pace",
    [({"recordingDurationSec": 90}, 20), ({"recordingDurationSec": 7.5}, 240), ({"recordingDurationSec": 0}, 0),
     ({"recordingDurationSec": None}, 0), ({}, 0)],
    ids=["real", "fraction", "zero", "null", "missing"],
)
def test_the_speaking_pace_uses_the_recording_duration_and_stays_as_sent_without_one(db, services, monkeypatch, duration, pace):
    monkeypatch.setattr(sessions, "transcribe_audio_bytes", lambda **kwargs: "em làm web, " * 10)
    answer_id = _add_recording(db, "video", answer={"telemetry_data": json.dumps({"speakingPace": 0, **duration})})

    _run(db, answer_id)

    assert json.loads(db.answers[answer_id]["telemetry_data"])["speakingPace"] == pace


def test_a_text_answer_is_scored_from_the_stored_text_without_a_follow_up(db, services):
    answer_id = db.add_job("text", answer={"answer_text": "I built a payment service"})

    _run(db, answer_id)

    assert services["score"][0].answer_text == "I built a payment service"
    assert db.answers[answer_id]["feedback"] == "Good"
    assert (services["stt"], services["follow_up"]) == (0, 0)


def test_words_recognised_in_the_browser_are_treated_like_a_recording(client, db, services, monkeypatch):
    async def cleanup(*, transcript, language, **kwargs):
        return f"{transcript} ({language})"

    monkeypatch.setattr(sessions, "_cleanup_transcript_for_question", cleanup)
    telemetry = {"recordingDurationSec": 60, "speakingPace": 1}

    response = client.post(
        f"/api/sessions/{SESSION_ID}/answers",
        json={"question_id": 1, "answer_text": "em dùng reac", "spoken_language": "vi", "telemetry_data": telemetry},
    )
    [answer_id] = db.answers
    _run(db, answer_id)

    answer = db.answers[answer_id]
    assert response.status_code == 200
    assert (answer["answer_text"], answer["feedback"]) == ("em dùng reac (vi)", "Good")
    assert json.loads(answer["telemetry_data"])["speakingPace"] == 4
    assert (services["stt"], services["follow_up"]) == (0, 1)
    assert services["score"][0].preferred_language == "vi" and services["score"][0].force_language


def test_written_answers_count_towards_the_limit_per_user(client, db, monkeypatch):
    monkeypatch.setattr(sessions, "STT_UPLOADS_PER_USER", 2)

    assert [_post_voice(client).status_code, _post_text(client).status_code] == [200, 200]
    blocked = _post_text(client, "one more")

    assert blocked.status_code == 429 and int(blocked.headers["Retry-After"]) > 0


def test_a_rerun_after_the_score_was_stored_only_adds_the_missing_follow_up(db, services):
    answer_id = _add_recording(db, answer={"feedback": "Good", "score": 7.0, "answer_text": "kept", "score_source": "fallback"})

    _run(db, answer_id)
    assert (services["stt"], services["score"], services["follow_up"]) == (0, [], 1)

    db.jobs[answer_id].update(available_at=0)
    _run(db, answer_id)
    assert services["follow_up"] == 1
    assert (db.answers[answer_id]["answer_text"], db.answers[answer_id]["score"]) == ("kept", 7.0)
    assert db.answers[answer_id]["score_source"] == "fallback"


def test_a_run_that_lost_its_job_writes_nothing(db, services, monkeypatch):
    answer_id = _add_recording(db)

    async def score(request):
        db.jobs[answer_id].update(run_id=uuid.uuid4())
        return ScoredAnswer(8.0, "Good", [], "model")

    monkeypatch.setattr(sessions, "score_answer", score)
    _run(db, answer_id)

    assert (db.answers[answer_id]["feedback"], db.answers[answer_id]["score_source"]) == ("PENDING", None)
    assert services["follow_up"] == 0


def test_recording_the_main_answer_again_gives_an_unanswered_follow_up(client, db, services, monkeypatch):
    async def generate(**kwargs):
        return {"follow_up_question_text": f"Question {len(services['score'])}?", "follow_up_style": "clarify"}

    monkeypatch.setattr(sessions, "_upsert_follow_up_question", UPSERT_FOLLOW_UP)
    monkeypatch.setattr(sessions, "generate_follow_up_question", generate)
    _post_voice(client, b"first take")
    [answer_id] = db.jobs
    _run(db, answer_id)
    db.jobs[answer_id].update(status="done")
    unanswered = {
        "answer_text": "", "score": 0.0, "score_source": None, "feedback": "", "telemetry_data": None, "answered_at": None
    }
    assert db.follow_up_rows[answer_id] == {"question_text": "Question 1?", **unanswered}
    db.follow_up_rows[answer_id].update(
        answer_text="Because of latency", score=7.0, score_source="model", feedback="Good", telemetry_data="{}", answered_at=1.0
    )

    _post_voice(client, b"second take")
    _run(db, answer_id)

    assert db.follow_up_rows[answer_id] == {"question_text": "Question 2?", **unanswered}


def test_a_second_take_that_cannot_be_transcribed_drops_the_follow_up_of_the_first(client, db, services, monkeypatch):
    async def generate(**kwargs):
        return {"follow_up_question_text": "Why?", "follow_up_style": "clarify"}

    def broken(**kwargs):
        raise subprocess.CalledProcessError(1, "whisper-cli")

    monkeypatch.setattr(sessions, "_upsert_follow_up_question", UPSERT_FOLLOW_UP)
    monkeypatch.setattr(sessions, "generate_follow_up_question", generate)
    _post_voice(client, b"first take")
    [answer_id] = db.jobs
    _run(db, answer_id)
    db.jobs[answer_id].update(status="done")
    db.follow_up_rows[answer_id].update(answer_text="Because of latency", score=7.0, score_source="model")

    monkeypatch.setattr(sessions, "transcribe_audio_bytes", broken)
    _post_voice(client, b"second take")
    _run(db, answer_id)

    assert db.answers[answer_id]["score_source"] == "error"
    assert db.follow_up_rows == {}


def test_a_replaced_run_does_not_write_its_follow_up_on_the_new_answer(client, db, services, monkeypatch):
    monkeypatch.setattr(sessions, "_upsert_follow_up_question", UPSERT_FOLLOW_UP)
    _post_voice(client)
    [answer_id] = db.jobs

    async def generate(**kwargs):
        # The score is stored, the follow-up is being written by the model, and the user sends a new answer.
        assert db.answers[answer_id]["feedback"] == "Good"
        await asyncio.to_thread(_post_text, client, "a new answer")
        return {"follow_up_question_text": "About the old recording?", "follow_up_style": "clarify"}

    monkeypatch.setattr(sessions, "generate_follow_up_question", generate)
    _run(db, answer_id)

    assert db.follow_ups == {}
    assert (db.answers[answer_id]["answer_text"], db.answers[answer_id]["feedback"]) == ("a new answer", "PENDING")
    assert (db.jobs[answer_id]["kind"], db.jobs[answer_id]["status"]) == ("text", "queued")


@pytest.mark.parametrize("source", ["model", "guard", "fallback"])
def test_the_source_of_a_score_is_stored_with_it(db, services, monkeypatch, source):
    async def score(request):
        return ScoredAnswer(3.0, "Feedback", [], source)

    monkeypatch.setattr(sessions, "score_answer", score)
    answer_id = db.add_job("text", answer={"answer_text": "I built a payment service"})

    _run(db, answer_id)

    assert (db.answers[answer_id]["score"], db.answers[answer_id]["score_source"]) == (3.0, source)


def test_a_scoring_error_is_stored_as_such(db, services, monkeypatch):
    async def score(request):
        raise RuntimeError

    monkeypatch.setattr(sessions, "score_answer", score)
    answer_id = db.add_job("text", answer={"answer_text": "I built a payment service"})

    _run(db, answer_id)

    answer = db.answers[answer_id]
    assert (answer["score"], answer["feedback"], answer["score_source"]) == (0, "Lỗi chấm điểm.", "error")


def test_a_replaced_answer_loses_the_source_of_its_old_score_and_a_repeat_keeps_it(client, db):
    assert _post_text(client).json()["score_source"] is None
    [job], [answer] = db.jobs.values(), db.answers.values()
    job.update(status="running")
    answer.update(feedback="Good", score=7.0, score_source="fallback")

    assert _post_text(client).json()["score_source"] == "fallback"  # the same submission again
    assert _post_text(client, "a better answer").json()["score_source"] is None
    assert answer["score_source"] is None


@pytest.mark.parametrize("kind", ["voice", "video"])
def test_a_failed_transcription_is_our_error_not_a_scored_answer(db, services, monkeypatch, kind):
    def broken(**kwargs):
        raise subprocess.CalledProcessError(1, "whisper-cli")

    async def cleanup(**kwargs):
        pytest.fail("there is no transcript to correct")

    monkeypatch.setattr(sessions, "transcribe_audio_bytes", broken)
    monkeypatch.setattr(sessions, "_cleanup_transcript_for_question", cleanup)
    telemetry = {"recordingDurationSec": 60, "speakingPace": 0, "fillerWordsCount": 0}
    answer_id = _add_recording(db, kind, answer={"telemetry_data": json.dumps(telemetry)})

    _run(db, answer_id)
    # The process can die between the stored result and the end of the job.
    db.jobs[answer_id].update(available_at=0)
    _run(db, answer_id)

    answer = db.answers[answer_id]
    # The review page knows both texts as a failure.
    assert (answer["answer_text"], answer["feedback"]) == ("[Lỗi STT]", "Lỗi xử lý.")
    assert (answer["score"], answer["score_source"]) == (0, "error")
    assert json.loads(answer["telemetry_data"]) == telemetry  # no speaking pace from the words of the error text
    assert (services["score"], services["follow_up"]) == ([], 0)


@pytest.mark.parametrize("returncode", [-15, -9, 255])
def test_a_recogniser_killed_by_a_signal_is_retried_not_stored(db, services, monkeypatch, returncode):
    def killed(**kwargs):
        raise subprocess.CalledProcessError(returncode, "whisper-cli")

    monkeypatch.setattr(sessions, "transcribe_audio_bytes", killed)
    answer_id = _add_recording(db)

    with pytest.raises(subprocess.CalledProcessError):
        _run(db, answer_id)

    assert db.answers[answer_id]["feedback"] == "PENDING"


def test_no_session_report_while_an_answer_is_still_queued(monkeypatch):
    class Db(FakeQueueDb):
        async def fetchval(self, query, *args):
            return True if "FROM jobs" in query else 1

        async def fetchrow(self, query, *args):
            pytest.fail("the report must wait for the next request")

    async def no_sleep(_seconds):
        return None

    async def pool():
        return Db()

    monkeypatch.setattr(sessions.asyncio, "sleep", no_sleep)
    monkeypatch.setattr(sessions, "create_pool", pool)

    asyncio.run(sessions._generate_session_report_background(session_id=SESSION_ID, language="vi"))


def test_a_session_without_a_question_set_uses_sql_that_postgres_accepts():
    queries = []

    class Db:
        async def fetchrow(self, query, *args):
            return {"role": "backend", "level": "junior", "major": "technology", "custom_questions": None}

        async def fetch(self, query, *args):
            queries.append(query)
            return []

    asyncio.run(sessions._load_session_bundle(Db(), session_id=SESSION_ID, user_id=USER.id))

    fallback = queries[-1]
    assert "FROM questions q" in fallback and "a.submitted_at" in fallback
    # Postgres rejects SELECT DISTINCT when ORDER BY uses a column that is not selected.
    assert "DISTINCT" not in fallback


def _run_worker(db, until, *, timeout=5):
    async def main():
        task, stop = job_queue.start_worker(db, sessions.run_answer_job)
        deadline = time.monotonic() + timeout
        while not until():
            assert time.monotonic() < deadline, "the worker did not get there in time"
            await asyncio.sleep(0.01)
        await job_queue.stop_worker(task, stop)

    asyncio.run(main())


def test_one_recogniser_at_a_time_and_slow_scoring_does_not_hold_up_the_next_recording(db, services, monkeypatch):
    for _ in range(3):
        _add_recording(db)
    running, peak, transcribed = 0, 0, 0

    def transcribe(**kwargs):
        nonlocal running, peak, transcribed
        running += 1
        peak = max(peak, running)
        time.sleep(0.05)
        running -= 1
        transcribed += 1
        return "transcript"

    async def score(request):
        while transcribed < 3:
            await asyncio.sleep(0.01)
        return ScoredAnswer(8.0, "Good", [], "model")

    monkeypatch.setattr(sessions, "transcribe_audio_bytes", transcribe)
    monkeypatch.setattr(sessions, "score_answer", score)

    _run_worker(db, lambda: all(job["status"] == "done" for job in db.jobs.values()))

    assert peak == 1


@pytest.mark.parametrize(
    "job, accepted",
    [
        ({"status": "queued", "attempts": 0}, False),
        ({"status": "running", "attempts": 1}, False),
        ({"status": "queued", "attempts": 1}, True),
        ({"status": "running", "attempts": 2}, True),
        ({"status": "queued", "attempts": 0, "created_at": datetime.now(timezone.utc) - timedelta(days=1)}, True),
        ({"status": "done", "attempts": 1}, True),
    ],
)
def test_only_first_runs_of_new_uploads_count_towards_the_limit(client, db, job, accepted):
    for _ in range(sessions.STT_MAX_PENDING):
        db.add_job("video", **job)

    assert _post_voice(client).status_code == (200 if accepted else 503)


def test_an_empty_text_does_not_replace_a_waiting_recording(client, db):
    _post_voice(client)
    [job] = db.jobs.values()
    before, files = dict(job), _stored_files()

    response = _post_text(client, "  ")

    assert (response.status_code, response.json()["feedback"]) == (200, "PENDING")
    assert list(db.jobs.values()) == [before] and _stored_files() == files

    _post_text(client, "a real answer")
    assert [job["kind"] for job in db.jobs.values()] == ["text"] and _stored_files() == []


def test_an_empty_text_is_still_an_answer_when_no_recording_is_waiting(client, db):
    assert _post_text(client, "").json()["feedback"] == "PENDING"
    assert [job["kind"] for job in db.jobs.values()] == ["text"]


def test_follow_up_telemetry_from_the_database_is_decoded():
    # asyncpg returns JSONB as text.
    row = {
        "id": uuid.uuid4(), "session_id": SESSION_ID, "question_id": 1, "answer_text": "x", "score": 1.0, "feedback": "ok",
        "submitted_at": datetime.now(timezone.utc), "telemetry_data": None, "follow_up_telemetry_data": '{"gazeRatio": 0.8}',
    }

    assert sessions._serialize_answer_row(row).follow_up_telemetry_data == {"gazeRatio": 0.8}
