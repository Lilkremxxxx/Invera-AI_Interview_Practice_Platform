import asyncio
import dataclasses
import json
import logging
import os
import sys
import time
import uuid

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "BE"))

from app.services import job_queue
from fake_queue_db import FakeQueueDb


@pytest.fixture(autouse=True)
def fast_queue(monkeypatch, tmp_path):
    monkeypatch.setattr(job_queue, "settings", dataclasses.replace(job_queue.settings, project_root=tmp_path))
    monkeypatch.setattr(job_queue, "POLL_SECONDS", 0.005)
    monkeypatch.setattr(job_queue, "RETRY_DELAY_SECONDS", 0)
    monkeypatch.setattr(job_queue, "SHUTDOWN_GRACE_SECONDS", 1)


def _work(db, handler, until, *, timeout=2):
    """Run the real worker until the condition holds, then stop it the way the app does."""

    async def main():
        stop = asyncio.Event()
        task = asyncio.create_task(job_queue.run_worker(db, handler, stop))
        deadline = time.monotonic() + timeout
        while not until():
            assert time.monotonic() < deadline, "the worker did not get there in time"
            await asyncio.sleep(0.005)
        await job_queue.stop_worker(task, stop)
        assert task.done()

    asyncio.run(main())


def _all(db, status):
    return lambda: all(job["status"] == status for job in db.jobs.values())


def test_a_job_runs_once_and_its_recording_is_deleted():
    db, seen = FakeQueueDb(), []
    name = job_queue.save_audio("user-1", b"audio", "answer.webm")
    answer_id = db.add_job(payload=json.dumps({"audio_file": name}))

    async def handler(pool, job):
        seen.append(job["answer_id"])
        assert job_queue.audio_path(name).read_bytes() == b"audio"

    _work(db, handler, _all(db, "done"))

    assert seen == [answer_id]
    assert not job_queue.audio_path(name).exists()


def test_a_job_whose_process_died_runs_again_after_the_lease():
    db, seen = FakeQueueDb(), []
    dead = db.add_job(status="running", attempts=1, run_id=uuid.uuid4(), available_at=time.time() - 1)
    alive = db.add_job(status="running", attempts=1, run_id=uuid.uuid4(), available_at=time.time() + 60)

    async def handler(pool, job):
        seen.append((job["answer_id"], job["attempts"]))

    _work(db, handler, lambda: db.jobs[dead]["status"] == "done")

    assert seen == [(dead, 2)]
    assert db.jobs[alive]["status"] == "running"


def test_the_lease_is_renewed_while_a_job_runs(monkeypatch):
    monkeypatch.setattr(job_queue, "LEASE_SECONDS", 0.1)
    monkeypatch.setattr(job_queue, "HEARTBEAT_SECONDS", 0.01)
    monkeypatch.setattr(job_queue, "settings", dataclasses.replace(job_queue.settings, interview_stt_concurrency=2))
    db, runs = FakeQueueDb(), []
    db.add_job()

    async def handler(pool, job):
        runs.append(job["run_id"])
        await asyncio.sleep(0.3)

    _work(db, handler, _all(db, "done"))

    assert len(runs) == 1


def test_an_unexpected_error_is_retried_then_shown_to_the_user(caplog):
    db, runs = FakeQueueDb(), []
    name = job_queue.save_audio("user-1", b"audio", "answer.webm")
    answer_id = db.add_job(payload=json.dumps({"audio_file": name}), answer={"answer_text": "something private"})

    async def handler(pool, job):
        runs.append(job["attempts"])
        assert job_queue.audio_path(name).exists()
        raise RuntimeError(db.answers[answer_id]["answer_text"])

    with caplog.at_level(logging.DEBUG):
        _work(db, handler, _all(db, "failed"))

    assert runs == [1, 2, 3]
    assert db.answers[answer_id]["feedback"] == "Lỗi xử lý."
    assert not job_queue.audio_path(name).exists()
    assert str(answer_id) in caplog.text and "RuntimeError" in caplog.text
    assert "something private" not in caplog.text


def test_a_retry_waits_for_its_backoff(monkeypatch):
    monkeypatch.setattr(job_queue, "RETRY_DELAY_SECONDS", 15)
    db, runs = FakeQueueDb(), []
    answer_id = db.add_job()

    async def handler(pool, job):
        runs.append(1)
        raise RuntimeError

    _work(db, handler, lambda: runs and db.jobs[answer_id]["status"] == "queued")

    assert len(runs) == 1
    assert 10 < db.jobs[answer_id]["available_at"] - time.time() <= 15


def test_a_job_that_kills_the_process_every_time_ends_as_failed():
    db = FakeQueueDb()
    answer_id = db.add_job(status="running", attempts=3, run_id=uuid.uuid4(), available_at=time.time() - 1)

    async def handler(pool, job):
        pytest.fail("no attempts left")

    _work(db, handler, _all(db, "failed"))

    assert db.answers[answer_id]["feedback"] == "Lỗi xử lý."


def test_failing_keeps_a_score_that_was_already_stored():
    db = FakeQueueDb()
    answer_id = db.add_job(answer={"feedback": "Good", "score": 7.5}, attempts=2)

    async def handler(pool, job):
        raise RuntimeError

    _work(db, handler, _all(db, "failed"))

    assert (db.answers[answer_id]["feedback"], db.answers[answer_id]["score"]) == ("Good", 7.5)


def test_shutdown_releases_a_long_job_without_using_up_an_attempt(monkeypatch):
    monkeypatch.setattr(job_queue, "SHUTDOWN_GRACE_SECONDS", 0.05)
    db, runs = FakeQueueDb(), []
    name = job_queue.save_audio("user-1", b"audio", "answer.webm")
    first = db.add_job(payload=json.dumps({"audio_file": name}))
    second = db.add_job()

    async def handler(pool, job):
        runs.append(job["answer_id"])
        await asyncio.sleep(60)

    _work(db, handler, lambda: runs)

    assert runs == [first]
    for answer_id in (first, second):
        assert (db.jobs[answer_id]["status"], db.jobs[answer_id]["attempts"]) == ("queued", 0)
        assert db.jobs[answer_id]["available_at"] <= time.time()
    assert db.answers[first]["feedback"] == "PENDING"
    assert job_queue.audio_path(name).exists()


def test_shutdown_lets_a_short_job_finish():
    db, started = FakeQueueDb(), []
    answer_id = db.add_job()

    async def handler(pool, job):
        started.append(1)
        await asyncio.sleep(0.05)

    _work(db, handler, lambda: started)

    assert db.jobs[answer_id]["status"] == "done"


def test_one_recording_at_a_time_and_text_does_not_wait_for_it():
    db = FakeQueueDb()
    for kind in ("voice", "video", "voice"):
        db.add_job(kind)
    text = db.add_job("text")
    running, peak, finished = set(), 0, []

    async def handler(pool, job):
        nonlocal peak
        if job["kind"] != "text":
            running.add(job["answer_id"])
            peak = max(peak, len(running))
            await asyncio.sleep(0.05)
            running.discard(job["answer_id"])
        finished.append(job["answer_id"])

    _work(db, handler, _all(db, "done"))

    assert peak == 1
    assert finished[0] == text


def test_a_superseded_run_does_not_close_the_new_job():
    db, runs = FakeQueueDb(), []
    answer_id = db.add_job()

    async def handler(pool, job):
        runs.append(job["dedupe_key"])
        if len(runs) == 1:
            assert await job_queue.enqueue(pool, answer_id=answer_id, kind="voice", payload={}, dedupe_key="new")

    _work(db, handler, _all(db, "done"))

    assert runs == ["k", "new"]


def test_start_removes_recordings_no_job_needs():
    db = FakeQueueDb()
    wanted, orphan = (job_queue.save_audio("user-1", b"audio", "answer.webm") for _ in range(2))
    for name in (wanted, orphan):
        os.utime(job_queue.audio_path(name), (time.time() - 5, time.time() - 5))
    db.add_job(payload=json.dumps({"audio_file": wanted}), available_at=time.time() + 60)

    async def handler(pool, job):
        pytest.fail("nothing is due")

    _work(db, handler, lambda: not job_queue.audio_path(orphan).exists())

    assert job_queue.audio_path(wanted).exists()


def test_the_stored_name_never_contains_the_client_filename():
    name = job_queue.save_audio("user-1", b"audio", "../../evil name.we$bm")

    assert job_queue.audio_path(name).read_bytes() == b"audio"
    assert name.startswith("user-1/") and name.endswith(".webm") and "evil" not in name and ".." not in name


def test_speech_temp_cleanup_cannot_reach_a_waiting_recording(monkeypatch):
    from app.services import interview_stt

    monkeypatch.setattr(interview_stt, "settings", job_queue.settings)
    job_queue.settings.interview_stt_temp_dir.mkdir(parents=True)
    path = job_queue.audio_path(job_queue.save_audio("user-1", b"audio", "answer.webm"))
    os.utime(path, (0, 0))
    os.utime(path.parent, (0, 0))

    interview_stt._remove_stale_temp_entries()

    assert path.exists()
