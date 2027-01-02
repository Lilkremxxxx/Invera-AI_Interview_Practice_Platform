"""Durable queue for answer jobs: one row per answer in `jobs`, worked off inside this process."""
from __future__ import annotations

import asyncio
import contextlib
import json
import logging
import re
import time
import traceback
import uuid
from pathlib import Path

import asyncpg

from app.core.config import settings


logger = logging.getLogger(__name__)

STT_KINDS = ("voice", "video")
MAX_ATTEMPTS = 3
RETRY_DELAY_SECONDS = 15
LEASE_SECONDS = 60
HEARTBEAT_SECONDS = 20
# shortcut: every lane slot asks the database once a second; use LISTEN/NOTIFY if there are ever many slots.
POLL_SECONDS = 1
SHUTDOWN_GRACE_SECONDS = 10


def audio_dir() -> Path:
    # Not the speech temp dir: that one is swept by age, and a waiting recording must survive.
    return settings.private_uploads_dir / "interview-jobs"


def audio_path(name: str) -> Path:
    return audio_dir() / name


def save_audio(user_id, data: bytes, filename: str | None) -> str:
    suffix = Path(filename or "").suffix
    if not re.fullmatch(r"\.[A-Za-z0-9]{1,8}", suffix):
        suffix = ".webm"
    name = f"{user_id}/{uuid.uuid4().hex}{suffix}"
    path = audio_path(name)
    path.parent.mkdir(parents=True, exist_ok=True)
    try:
        path.write_bytes(data)
    except OSError:
        path.unlink(missing_ok=True)
        raise
    return name


def remove_audio(name: str | None) -> None:
    if name:
        audio_path(name).unlink(missing_ok=True)


async def enqueue(db: asyncpg.Connection, *, answer_id, kind: str, payload: dict, dedupe_key: str) -> bool:
    """False when the same submission is already queued or running. Anything else replaces the answer's job."""
    return bool(
        await db.fetchval(
            """
            INSERT INTO jobs (answer_id, kind, payload, dedupe_key)
            VALUES ($1, $2, $3::jsonb, $4)
            ON CONFLICT (answer_id) DO UPDATE
            SET kind = EXCLUDED.kind, payload = EXCLUDED.payload, dedupe_key = EXCLUDED.dedupe_key,
                status = 'queued', attempts = 0, run_id = NULL,
                available_at = NOW(), created_at = NOW(), updated_at = NOW()
            WHERE jobs.status NOT IN ('queued', 'running') OR jobs.dedupe_key <> EXCLUDED.dedupe_key
            RETURNING TRUE
            """,
            answer_id, kind, json.dumps(payload), dedupe_key,
        )
    )


async def claim(pool: asyncpg.Pool, kinds):
    async with pool.acquire() as db:
        return await db.fetchrow(
            """
            UPDATE jobs
            SET status = 'running', attempts = attempts + 1, run_id = gen_random_uuid(),
                available_at = NOW() + $2::float8 * INTERVAL '1 second', updated_at = NOW()
            WHERE answer_id = (
                SELECT waiting.answer_id
                FROM jobs waiting
                JOIN answers ON answers.id = waiting.answer_id
                JOIN sessions ON sessions.id = answers.session_id
                WHERE waiting.status IN ('queued', 'running') AND waiting.available_at <= NOW()
                  AND waiting.kind = ANY($1::text[])
                -- The user with the fewest running jobs first, so nobody fills every slot while others wait.
                ORDER BY (
                    SELECT COUNT(*)
                    FROM jobs busy
                    JOIN answers busy_answers ON busy_answers.id = busy.answer_id
                    JOIN sessions busy_sessions ON busy_sessions.id = busy_answers.session_id
                    WHERE busy.status = 'running' AND busy.available_at > NOW()
                      AND busy_sessions.user_id = sessions.user_id
                ), waiting.available_at
                LIMIT 1
                FOR UPDATE OF waiting SKIP LOCKED
            )
            RETURNING answer_id, kind, payload, dedupe_key, attempts, run_id
            """,
            list(kinds), float(LEASE_SECONDS),
        )


async def lock_answer(db: asyncpg.Connection, job) -> bool:
    """Call inside a transaction, before writing the answer: False if this run no longer owns the job."""
    await db.execute("SELECT 1 FROM answers WHERE id = $1 FOR UPDATE", job["answer_id"])
    return bool(
        await db.fetchval("SELECT TRUE FROM jobs WHERE answer_id = $1 AND run_id = $2", job["answer_id"], job["run_id"])
    )


async def _close(db: asyncpg.Connection, job, status: str) -> bool:
    return bool(
        await db.fetchval(
            """
            UPDATE jobs SET status = $3, run_id = NULL, updated_at = NOW()
            WHERE answer_id = $1 AND run_id = $2
            RETURNING TRUE
            """,
            job["answer_id"], job["run_id"], status,
        )
    )


async def _finish(pool: asyncpg.Pool, job, status: str) -> None:
    async with pool.acquire() as db, db.transaction():
        if not await lock_answer(db, job) or not await _close(db, job, status):
            return
        if status == "failed":
            await db.execute(
                """
                UPDATE answers
                SET feedback = $1, score = 0, score_source = 'error', submitted_at = NOW()
                WHERE id = $2 AND feedback = 'PENDING'
                """,
                "Lỗi xử lý.", job["answer_id"],
            )
    remove_audio(json.loads(job["payload"]).get("audio_file"))


async def _requeue(pool: asyncpg.Pool, job, *, delay: float, refund: int) -> None:
    async with pool.acquire() as db:
        await db.execute(
            """
            UPDATE jobs
            SET status = 'queued', run_id = NULL, updated_at = NOW(),
                available_at = NOW() + $3::float8 * INTERVAL '1 second', attempts = attempts - $4::int
            WHERE answer_id = $1 AND run_id = $2
            """,
            job["answer_id"], job["run_id"], float(delay), refund,
        )


async def _keep_lease(pool: asyncpg.Pool, job) -> None:
    while True:
        await asyncio.sleep(HEARTBEAT_SECONDS)
        try:
            async with pool.acquire() as db:
                await db.execute(
                    """
                    UPDATE jobs SET available_at = NOW() + $3::float8 * INTERVAL '1 second'
                    WHERE answer_id = $1 AND run_id = $2
                    """,
                    job["answer_id"], job["run_id"], float(LEASE_SECONDS),
                )
        except Exception as exc:
            logger.warning("Answer job lease not renewed: answer_id=%s error=%s", job["answer_id"], type(exc).__name__)


def _stopping() -> bool:
    """True if this task was asked to stop, False if something it awaited was cancelled on its own."""
    return asyncio.current_task().cancelling() > 0


async def _run(pool: asyncpg.Pool, job, handler) -> None:
    if job["attempts"] > MAX_ATTEMPTS:
        logger.error("Answer job failed: kind=%s answer_id=%s, the process died on every attempt", job["kind"], job["answer_id"])
        await _finish(pool, job, "failed")
        return

    lease = asyncio.create_task(_keep_lease(pool, job))
    try:
        await handler(pool, job)
        await _finish(pool, job, "done")
    except (Exception, asyncio.CancelledError) as exc:
        if _stopping():
            # If this fails too, the lease runs out and the next process picks the job up.
            with contextlib.suppress(Exception):
                await _requeue(pool, job, delay=0, refund=1)
            raise
        # Frames and type only: database errors quote the row, which holds the candidate's words.
        logger.error(
            "Answer job error: kind=%s answer_id=%s attempt=%s/%s error=%s\n%s",
            job["kind"], job["answer_id"], job["attempts"], MAX_ATTEMPTS, type(exc).__name__,
            "".join(traceback.format_tb(exc.__traceback__)),
        )
        if job["attempts"] >= MAX_ATTEMPTS:
            await _finish(pool, job, "failed")
        else:
            await _requeue(pool, job, delay=RETRY_DELAY_SECONDS * job["attempts"], refund=0)
    finally:
        lease.cancel()


async def _work_slot(pool: asyncpg.Pool, handler, kinds, stop: asyncio.Event) -> None:
    while not stop.is_set():
        try:
            job = await claim(pool, kinds)
            if job is not None:
                await _run(pool, job, handler)
                continue
        except (Exception, asyncio.CancelledError) as exc:
            if isinstance(exc, asyncio.CancelledError) and _stopping():
                raise
            logger.warning("Answer queue unavailable: %s", type(exc).__name__)
        with contextlib.suppress(asyncio.TimeoutError):
            await asyncio.wait_for(stop.wait(), POLL_SECONDS)


async def _remove_orphan_audio(pool: asyncpg.Pool, started: float) -> None:
    """Recordings left by a crash. Anything newer than this process may belong to a request still being handled."""
    async with pool.acquire() as db:
        rows = await db.fetch(
            "SELECT payload->>'audio_file' AS audio_file FROM jobs WHERE status IN ('queued', 'running') AND payload ? 'audio_file'"
        )
    wanted = {audio_path(row["audio_file"]) for row in rows}
    for path in audio_dir().glob("*/*"):
        if path not in wanted and path.stat().st_mtime < started:
            path.unlink(missing_ok=True)


async def run_worker(pool: asyncpg.Pool, handler, stop: asyncio.Event) -> None:
    started = time.time()
    try:
        await _remove_orphan_audio(pool, started)
    except Exception as exc:
        logger.warning("Orphan recording cleanup failed: %s", type(exc).__name__)

    # Separate lanes: a typed answer must not wait minutes behind speech recognition. The recording lane has room for
    # answers that are being scored; the handler itself limits how many recognisers run.
    recognising, scoring = max(1, settings.interview_stt_concurrency), max(1, settings.deepseek_scoring_concurrency)
    async with asyncio.TaskGroup() as group:
        for kinds, slots in ((STT_KINDS, recognising + scoring), (("text",), scoring)):
            for _ in range(slots):
                group.create_task(_work_slot(pool, handler, kinds, stop))


def _log_unexpected_end(task: asyncio.Task, stop: asyncio.Event) -> None:
    error = None if task.cancelled() else task.exception()
    if error is not None or not stop.is_set():
        errors = getattr(error, "exceptions", [error])  # a TaskGroup wraps them
        logger.error("Answer queue stopped, no answers are processed until a restart: %s", ", ".join(type(e).__name__ for e in errors))


def start_worker(pool: asyncpg.Pool, handler) -> tuple[asyncio.Task, asyncio.Event]:
    stop = asyncio.Event()
    task = asyncio.create_task(run_worker(pool, handler, stop))
    task.add_done_callback(lambda ended: _log_unexpected_end(ended, stop))
    return task, stop


async def stop_worker(task: asyncio.Task, stop: asyncio.Event) -> None:
    """Stop claiming, give running jobs a short time to finish, then release them for the next start."""
    stop.set()
    await asyncio.wait({task}, timeout=SHUTDOWN_GRACE_SECONDS)
    task.cancel()
    await asyncio.gather(task, return_exceptions=True)
