#!/usr/bin/env bash
# Runs the answer queue against a real Postgres: first the SQL, then a server that is killed in the middle of a job.
# The pytest suite uses an in-memory stand-in for the jobs table, so only this script proves the locking.
# Needs PG_HOST, PG_PORT, PG_DBNAME, PG_USER (may create databases), PG_PASSWORD and SECRET_KEY.
set -euo pipefail
cd "$(dirname "$0")/../.."
ROOT=$PWD
export PGHOST=$PG_HOST PGPORT=$PG_PORT PGUSER=$PG_USER PGPASSWORD=$PG_PASSWORD
# Own database: auth_postgres.sh already loaded the base schema into the other one.
psql -q -v ON_ERROR_STOP=1 -d "$PG_DBNAME" -c "CREATE DATABASE ${PG_DBNAME}_queue"
export PG_DBNAME=${PG_DBNAME}_queue
export PGDATABASE=$PG_DBNAME
export CORS_ALLOWED_ORIGINS=http://127.0.0.1:9101
BASE=http://127.0.0.1:9101
ORIGIN="Origin: $CORS_ALLOWED_ORIGINS"
WORK=$(mktemp -d)
LOG=$WORK/server.log
failed=0

psql -q -v ON_ERROR_STOP=1 -f tests/smoke/base_schema.sql >/dev/null

echo "== SQL =="
(cd BE && python -) <<'PY'
import asyncio
import contextlib
import json
import os
import time
import uuid
from types import SimpleNamespace

from fastapi import HTTPException

from app import main
from app.api.endpoints import admin, sessions
from app.db.session import close_pool, create_pool
from app.services import evaluation, job_queue, scoring


class One:
    """Hands out one fixed connection, so that a claim can stay inside an open transaction."""

    def __init__(self, conn):
        self.conn = conn

    @contextlib.asynccontextmanager
    async def acquire(self):
        yield self.conn


def check(ok, label):
    print("ok  " if ok else "FAIL", label)
    if not ok:
        raise SystemExit(1)


async def run():
    await main._run_startup_migrations()
    pool = await create_pool()
    for migration in ("027_create_jobs.sql", "028_add_score_source.sql"):
        await pool.execute((main.BASE_DIR / "migrations" / migration).read_text(encoding="utf-8"))
        check(True, f"migration {migration[:3]} can run twice")

    user = await pool.fetchval(
        "INSERT INTO users (email, password_hash, email_verified) VALUES ('queue@example.invalid', 'x', true) RETURNING id"
    )
    session = await pool.fetchval(
        "INSERT INTO sessions (user_id, role, level, language) VALUES ($1, 'backend', 'junior', 'en') RETURNING id", user
    )
    questions = [
        row["id"]
        for row in await pool.fetch(
            "INSERT INTO questions (role, level, text, category) "
            "SELECT 'backend', 'junior', 'Question ' || n, 'General' FROM generate_series(1, 10) n RETURNING id"
        )
    ]

    async def add(index, kind="text", key="k", payload=None):
        answer = await pool.fetchval(
            "INSERT INTO answers (session_id, question_id, feedback) VALUES ($1, $2, 'PENDING') RETURNING id",
            session, questions[index],
        )
        assert await job_queue.enqueue(pool, answer_id=answer, kind=kind, payload=payload or {}, dedupe_key=key)
        return answer

    async def job(answer):
        return await pool.fetchrow("SELECT * FROM jobs WHERE answer_id = $1", answer)

    async def work(handler, answer, status):
        stop = asyncio.Event()
        task = asyncio.create_task(job_queue.run_worker(pool, handler, stop))
        for _ in range(200):
            if (await job(answer))["status"] == status:
                break
            await asyncio.sleep(0.1)
        await job_queue.stop_worker(task, stop)
        return (await job(answer))["status"] == status

    # Claim: the second worker skips the row the first one has locked, without waiting for it.
    first, second = await add(0), await add(1)
    async with pool.acquire() as a, pool.acquire() as b:
        open_transaction = a.transaction()
        await open_transaction.start()
        job_a = await job_queue.claim(One(a), ("text",))
        job_b = await asyncio.wait_for(job_queue.claim(One(b), ("text",)), 3)
        nothing = await asyncio.wait_for(job_queue.claim(One(b), ("text",)), 3)
        await open_transaction.commit()
    check([job_a["answer_id"], job_b["answer_id"], nothing] == [first, second, None], "SKIP LOCKED: two workers, two jobs, no waiting")
    check(await job_queue.claim(pool, ("text",)) is None, "a job with a live lease is not claimed again")

    # The worker of job_a dies: its lease runs out.
    await pool.execute("UPDATE jobs SET available_at = NOW() - INTERVAL '1 second' WHERE answer_id = $1", first)
    again = await job_queue.claim(pool, ("text",))
    check(again["answer_id"] == first and again["attempts"] == 2 and again["run_id"] != job_a["run_id"], "a stale lease is reclaimed")
    async with pool.acquire() as db, db.transaction():
        check(not await job_queue.lock_answer(db, job_a), "the dead run may no longer write")
    await job_queue._finish(pool, job_a, "done")
    check((await job(first))["status"] == "running", "the dead run cannot close the job")
    async with pool.acquire() as db, db.transaction():
        check(await job_queue.lock_answer(db, again), "the new run may write")
    await job_queue._finish(pool, again, "done")
    await job_queue._finish(pool, job_b, "done")

    # Fairness: someone else's later answer goes before the second answer of a user who already has one running.
    other_user = await pool.fetchval(
        "INSERT INTO users (email, password_hash, email_verified) VALUES ('other@example.invalid', 'x', true) RETURNING id"
    )
    other_session = await pool.fetchval(
        "INSERT INTO sessions (user_id, role, level, language) VALUES ($1, 'backend', 'junior', 'en') RETURNING id", other_user
    )
    mine = [await add(8), await add(9)]
    theirs = await pool.fetchval(
        "INSERT INTO answers (session_id, question_id, feedback) VALUES ($1, $2, 'PENDING') RETURNING id",
        other_session, questions[0],
    )
    await job_queue.enqueue(pool, answer_id=theirs, kind="text", payload={}, dedupe_key="k")
    claimed = [await job_queue.claim(pool, ("text",)) for _ in range(3)]
    check([row["answer_id"] for row in claimed] == [mine[0], theirs, mine[1]], "one user cannot take every slot")
    for row in claimed:
        await job_queue._finish(pool, row, "done")
    check((await job(first))["status"] == "done", "the new run closes the job")

    # Duplicates.
    third = await add(2, key="same")
    check(not await job_queue.enqueue(pool, answer_id=third, kind="text", payload={}, dedupe_key="same"), "duplicate ignored while queued")
    old = await job_queue.claim(pool, ("text",))
    check(not await job_queue.enqueue(pool, answer_id=third, kind="text", payload={}, dedupe_key="same"), "duplicate ignored while running")
    check((await job(third))["run_id"] == old["run_id"], "the running job is untouched")
    check(await job_queue.enqueue(pool, answer_id=third, kind="text", payload={}, dedupe_key="other"), "a different submission replaces it")
    await job_queue._finish(pool, old, "done")
    row = await job(third)
    check((row["status"], row["attempts"]) == ("queued", 0), "the replaced run cannot close the new job")
    await pool.execute("DELETE FROM answers WHERE id = $1", third)
    check(await job(third) is None, "a deleted answer takes its job with it")

    # Two clicks at the same moment, on two connections, for a question without an answer.
    async def click():
        async with pool.acquire() as db:
            return await sessions._queue_answer_job(
                db, kind="text", session_id=session, question_id=questions[3], answer_text="I built a payment service",
                telemetry_json='{"gazeRatio": 0.8}', payload={"feedback_language": "en", "force_feedback_language": True},
                dedupe_key="click",
            )

    rows = await asyncio.gather(*(click() for _ in range(5)))
    count = await pool.fetchval("SELECT COUNT(*) FROM answers WHERE session_id = $1 AND question_id = $2", session, questions[3])
    check(len({row["id"] for row in rows}) == 1 and count == 1, "five simultaneous submissions make one answer and one job")
    clicked = rows[0]["id"]
    check(await work(sessions.run_answer_job, clicked, "done"), "the worker runs the real job")
    answer = await pool.fetchrow("SELECT * FROM answers WHERE id = $1", clicked)
    check(answer["feedback"] not in ("PENDING", "Lỗi xử lý.", "Lỗi chấm điểm."), "the answer is scored")
    check(answer["score_source"] == "guard", "a five-word answer is stored with the source guard")

    async def submit(text):
        async with pool.acquire() as db:
            row = await sessions._queue_answer_job(
                db, kind="text", session_id=session, question_id=questions[3], answer_text=text, telemetry_json=None,
                payload={"feedback_language": "en", "force_feedback_language": True}, dedupe_key=sessions._dedupe_key(text.encode()),
            )
        check((row["feedback"], row["score_source"]) == ("PENDING", None), "a new submission clears the source")

    # CI has no model key, so a full answer gets the keyword score.
    await submit("I built a payment service in Python because the old one lost jobs, so I added a durable queue and retries")
    check(await work(sessions.run_answer_job, clicked, "done"), "the longer answer is processed")
    source = await pool.fetchval("SELECT score_source FROM answers WHERE id = $1", clicked)
    check(source == ("model" if scoring._deepseek_is_enabled() else "fallback"), "the keyword score is stored with the source fallback")

    async def no_score(_request):
        raise RuntimeError

    real_score, sessions.score_answer = sessions.score_answer, no_score
    await submit("an answer whose scoring fails")
    check(await work(sessions.run_answer_job, clicked, "done"), "the answer whose scoring fails is processed")
    sessions.score_answer = real_score
    answer = await pool.fetchrow("SELECT feedback, score_source FROM answers WHERE id = $1", clicked)
    check(tuple(answer) == ("Lỗi chấm điểm.", "error"), "a scoring error is stored with the source error")

    # A regenerated follow-up is a new question: nothing of the old answer stays.
    async def new_question(**_kwargs):
        return {"follow_up_style": "clarify", "follow_up_question_text": "the new question"}

    await pool.execute(
        "INSERT INTO interview_follow_ups "
        "(session_id, parent_answer_id, question_text, answer_text, score, score_source, feedback, telemetry_data, answered_at) "
        "VALUES ($1, $2, 'the old question', 'old', 7, 'model', 'old', '{}', NOW())", session, clicked,
    )
    real_generate, sessions.generate_follow_up_question = sessions.generate_follow_up_question, new_question
    question_row = await pool.fetchrow("SELECT * FROM questions WHERE id = $1", questions[3])
    async with pool.acquire() as db:
        await sessions._upsert_follow_up_question(
            db=db, session_id=session, answer_id=clicked, answer_text="x", score=1.0, question_row=question_row, language="en",
        )
    sessions.generate_follow_up_question = real_generate
    row = await pool.fetchrow(
        "SELECT question_text, answer_text, score::float, score_source, feedback, telemetry_data, answered_at "
        "FROM interview_follow_ups WHERE parent_answer_id = $1", clicked,
    )
    check(tuple(row) == ("the new question", "", 0.0, None, "", None, None), "a regenerated follow-up starts unanswered")

    # The next take cannot be transcribed: our error, no score, and the follow-up of the earlier take goes.
    def no_transcript(**_kwargs):
        raise RuntimeError

    real_transcribe, sessions.transcribe_audio_bytes = sessions.transcribe_audio_bytes, no_transcript
    async with pool.acquire() as db:
        await sessions._queue_recording(
            db, kind="voice", user_id=user, session_id=session, question_id=questions[3], raw_bytes=b"x", filename="a.webm",
            telemetry_json=None, language="en", feedback_language="en",
        )
    check(await work(sessions.run_answer_job, clicked, "done"), "the recording that cannot be transcribed is processed")
    sessions.transcribe_audio_bytes = real_transcribe
    row = await pool.fetchrow("SELECT answer_text, score::float, score_source, feedback FROM answers WHERE id = $1", clicked)
    check(tuple(row) == ("[Lỗi STT]", 0.0, "error", "Lỗi xử lý."), "a failed transcription is stored with the source error")
    left = await pool.fetchval("SELECT COUNT(*) FROM interview_follow_ups WHERE parent_answer_id = $1", clicked)
    check(left == 0, "a failed transcription leaves no follow-up")

    # A new answer arrives while the real run_answer_job waits for a model call. Only the model calls are stand-ins;
    # they wait for an event, so the replacement always lands at the same point.
    async def replaced_during(held, question, label):
        reached, release = asyncio.Event(), asyncio.Event()

        async def wait_here():
            reached.set()
            await release.wait()

        async def score(_request):
            if held == "score":
                await wait_here()
            return scoring.ScoredAnswer(9.0, "score of the old recording", [], "model")

        async def follow_up(**_kwargs):
            if held == "follow-up":
                await wait_here()
            return {"follow_up_style": "clarify", "follow_up_question_text": "about the old recording"}

        async def queue(kind, text, payload, key):
            async with pool.acquire() as db:
                return await sessions._queue_answer_job(
                    db, kind=kind, session_id=session, question_id=question, answer_text=text, telemetry_json=None,
                    payload={"language": "en", "feedback_language": "en", "force_feedback_language": True, **payload}, dedupe_key=key,
                )

        real = sessions.score_answer, sessions.generate_follow_up_question, sessions.transcribe_audio_bytes
        sessions.score_answer, sessions.generate_follow_up_question = score, follow_up
        sessions.transcribe_audio_bytes = lambda **_kwargs: "words of the old recording"
        try:
            audio = job_queue.save_audio(user, b"x", "a.webm")
            answer_id = (await queue("voice", "Đang xử lý...", {"audio_file": audio}, "old"))["id"]
            old = await job_queue.claim(pool, ("voice",))
            assert old["answer_id"] == answer_id
            run_old = asyncio.create_task(sessions.run_answer_job(pool, old))
            await asyncio.wait_for(reached.wait(), 10)
            await queue("text", "", {}, "empty")
            check((await job(answer_id))["run_id"] == old["run_id"], f"{label}: an empty text does not replace the recording")
            await queue("text", "the new answer", {}, "new")
            release.set()
            await asyncio.wait_for(run_old, 10)
            await job_queue._finish(pool, old, "done")
        finally:
            sessions.score_answer, sessions.generate_follow_up_question, sessions.transcribe_audio_bytes = real
        row = await pool.fetchrow("SELECT answer_text, feedback, score_source FROM answers WHERE id = $1", answer_id)
        check(tuple(row) == ("the new answer", "PENDING", None), f"{label}: the replaced run does not touch the new answer")
        check(
            await pool.fetchval("SELECT COUNT(*) FROM interview_follow_ups WHERE parent_answer_id = $1", answer_id) == 0,
            f"{label}: the replaced run writes no follow-up",
        )
        check((await job(answer_id))["status"] == "queued", f"{label}: the new job is still waiting")
        await pool.execute("DELETE FROM answers WHERE id = $1", answer_id)

    await replaced_during("score", questions[2], "replaced while scoring")
    await replaced_during("follow-up", questions[2], "replaced while writing the follow-up")

    # The upload limit counts only the first run of recordings that arrived since this process started.
    async def accepts_upload():
        try:
            await sessions._check_stt_capacity(pool, uuid.uuid4())
            return True
        except HTTPException:
            return False

    waiting = [await add(2, kind="voice") for _ in range(sessions.STT_MAX_PENDING)]
    check(not await accepts_upload(), "upload limit: new recordings count")
    for change, label in (
        ("status = 'queued', attempts = 1", "retries do not count"),
        ("status = 'queued', attempts = 0, created_at = NOW() - INTERVAL '1 day'", "work recovered after a restart does not count"),
    ):
        await pool.execute(f"UPDATE jobs SET {change} WHERE answer_id = ANY($1::uuid[])", waiting)
        check(await accepts_upload(), f"upload limit: {label}")
    await pool.execute("DELETE FROM answers WHERE id = ANY($1::uuid[])", waiting)

    # Attempts are bounded, both for errors and for a process that dies every time.
    job_queue.RETRY_DELAY_SECONDS = 0
    seen = []

    async def broken(_pool, item):
        seen.append(item["attempts"])
        raise RuntimeError

    fourth = await add(4)
    check(await work(broken, fourth, "failed") and seen == [1, 2, 3], "three attempts, then failed")
    answer = await pool.fetchrow("SELECT feedback, score_source FROM answers WHERE id = $1", fourth)
    check(tuple(answer) == ("Lỗi xử lý.", "error"), "the user sees the failure, and its source is error")
    fifth = await add(5)
    await pool.execute(
        "UPDATE jobs SET status = 'running', attempts = 3, run_id = $2, available_at = NOW() - INTERVAL '1 second' WHERE answer_id = $1",
        fifth, uuid.uuid4(),
    )
    seen.clear()
    check(await work(broken, fifth, "failed") and seen == [], "no fourth run after three dead processes")

    # Lease renewal and orphan cleanup only log their errors, so check the effect.
    job_queue.HEARTBEAT_SECONDS = 0.1
    orphan, wanted = (job_queue.audio_path(job_queue.save_audio(user, b"x", "a.webm")) for _ in range(2))
    for path in (orphan, wanted):
        os.utime(path, (time.time() - 60,) * 2)
    lease_left = []

    async def slow(db_pool, item):
        job_queue.LEASE_SECONDS = 500
        await asyncio.sleep(1)
        lease_left.append(
            await db_pool.fetchval("SELECT EXTRACT(EPOCH FROM available_at - NOW())::float8 FROM jobs WHERE answer_id = $1", item["answer_id"])
        )
        check(wanted.exists() and not orphan.exists(), "only the recording no job needs is removed")

    sixth = await add(6, kind="voice", payload={"audio_file": wanted.relative_to(job_queue.audio_dir()).as_posix()})
    check(await work(slow, sixth, "done") and lease_left[0] > 400, "the lease is renewed while the job runs")
    check(not wanted.exists(), "a finished job deletes its recording")

    # Averages: an error does not count, a score without a source does, and only errors give no average.
    other = await pool.fetchval(
        "INSERT INTO users (email, password_hash, email_verified) VALUES ('average@example.invalid', 'x', true) RETURNING id"
    )
    person, request = SimpleNamespace(id=other), SimpleNamespace(headers={"x-ui-language": "en"})
    want = {}
    for days, (average, scores) in enumerate([(None, [(0, "error")]), (4.0, [(8, "model"), (0, "error"), (4, "fallback"), (0, None)])]):
        rated = await pool.fetchval(
            "INSERT INTO sessions (user_id, role, level, language, status, created_at) "
            "VALUES ($1, 'backend', 'junior', 'en', 'COMPLETED', NOW() - $2::float8 * INTERVAL '1 day') RETURNING id", other, float(9 - days),
        )
        want[rated] = average
        for question, (score, source) in zip(questions, scores):
            await pool.execute(
                "INSERT INTO answers (session_id, question_id, score, score_source, feedback) VALUES ($1, $2, $3, $4, 'x')",
                rated, question, score, source,
            )
    sessions._schedule_session_report_generation = lambda **_kwargs: None
    listed = await sessions.list_sessions(db=pool, current_user=person)
    check({row.id: row.avg_score for row in listed} == want, "average: session list")
    overview = await sessions.get_telemetry_overview(db=pool, current_user=person)
    check({row.session_id: row.avg_score for row in overview.sessions} == want, "average: telemetry overview")
    everyone = await admin.admin_list_sessions(db=pool, _=None, search="average@example.invalid")
    check({uuid.UUID(row["id"]): row["avg_score"] for row in everyone["items"]} == want, "average: admin sessions")
    async with pool.acquire() as db:
        positive = [float(row["score"]) for row in await db.fetch("SELECT score FROM answers WHERE score > 0")]
        average = (await admin.admin_stats(db=db, _=None))["avg_score"]
        check(abs(average - sum(positive) / len(positive)) <= 0.051, "average: admin statistics")
        undo = db.transaction()
        await undo.start()
        await db.execute("UPDATE answers SET score = 0")
        check((await admin.admin_stats(db=db, _=None))["avg_score"] is None, "average: admin statistics without a score")
        await undo.rollback()
    for rated, average in want.items():
        bundle = await sessions._load_session_bundle(pool, session_id=rated, user_id=other)
        check(bundle["avg_score"] == average, f"average: one session, {average}")
        done = await sessions.complete_session(rated, request, True, pool, person)
        check(done.avg_score == average, f"average: completed session, {average}")
        await pool.execute("UPDATE sessions SET evaluation_report = 'x' WHERE id = $1", rated)
        done = await sessions.complete_session(rated, request, True, pool, person)
        check(done.avg_score == average, f"average: session completed earlier, {average}")

    prompts = []

    async def no_model(*, user_prompt, **_kwargs):
        prompts.append(json.loads(user_prompt))
        raise RuntimeError

    evaluation.create_chat_completion = no_model
    await evaluation.generate_session_evaluation_and_plan(pool, list(want)[1], "backend", "junior", "technology", "en")
    check("Average Answer Score: N/A" in prompts[0]["previous_session_metrics"], "average: previous session in the report")
    check([item["score"] for item in prompts[0]["interview_session"]].count(None) == 1, "the report gets no score for an error")
    await pool.execute("DELETE FROM sessions WHERE user_id = $1", other)
    await pool.execute("DELETE FROM users WHERE id = $1", other)
    await close_pool()


asyncio.run(run())
PY

echo "== server killed in the middle of a job =="
# Stand-ins for ffmpeg and whisper.cpp; the recogniser hangs while $WORK/slow exists.
mkdir -p "$WORK/bin" "$WORK/whisper/repo/build/bin" "$WORK/whisper/repo/models"
touch "$WORK/whisper/repo/models/ggml-small.bin" "$WORK/whisper/repo/models/ggml-small.en.bin"
printf '#!/usr/bin/env bash\nexit 0\n' >"$WORK/bin/ffmpeg"
cat >"$WORK/whisper/repo/build/bin/whisper-cli" <<SH
#!/usr/bin/env bash
echo \$\$ >>"$WORK/recogniser.pids"
if [ -e "$WORK/slow" ]; then exec sleep 120; fi
while [ "\$1" != "-of" ]; do shift; done
echo "I built a payment service in Python with a durable queue" >"\$2.txt"
SH
: >"$WORK/recogniser.pids"
chmod +x "$WORK/bin/ffmpeg" "$WORK/whisper/repo/build/bin/whisper-cli"
export PATH="$WORK/bin:$PATH" WHISPER_RUNTIME_ROOT="$WORK/whisper"

sql() { psql -Atq -v ON_ERROR_STOP=1 -c "$1"; }

fail() {  # fail <message>; the log only holds this script's made-up data, and uvicorn logs no headers or bodies
  echo "FAIL $1"
  echo "--- last lines of the server log"; tail -60 "$LOG"; echo "---"
  failed=1
}

same() {  # same <label> <got> <want>
  if [ "$2" = "$3" ]; then echo "ok   $1"; else fail "$1: got '$2', want '$3'"; fi
}

start_server() {
  (cd BE && exec python -m uvicorn app.main:app --host 127.0.0.1 --port 9101) >>"$LOG" 2>&1 &
  server_pid=$!
  for _ in $(seq 1 60); do
    curl --max-time 5 -fs "$BASE/healthz" >/dev/null 2>&1 && return 0
    sleep 1
  done
  fail "the server did not start"
  return 1
}

wait_for() {  # wait_for <label> <want> <sql>; up to 40 s
  local got
  for _ in $(seq 1 80); do
    got=$(sql "$3")
    [ "$got" = "$2" ] && { echo "ok   $1"; return 0; }
    sleep 0.5
  done
  fail "$1: got '$got', want '$2'"
}

recogniser_started() {  # recogniser_started <n>
  for _ in $(seq 1 60); do
    [ "$(wc -l <"$WORK/recogniser.pids")" -ge "$1" ] && return 0
    sleep 0.5
  done
  fail "the recogniser did not start"; exit 1
}

stop_recogniser() { kill "$(tail -1 "$WORK/recogniser.pids")" 2>/dev/null || true; }

record() {  # record <question id>; prints the response
  curl --max-time 30 -s -X POST -H "$ORIGIN" -H "Authorization: Bearer $TOKEN" \
    -F "audio=@$WORK/answer.webm;type=audio/webm" -F language=en -F "question_id=$1" "$BASE/api/sessions/$SESSION/stt"
}

state() { echo "select j.status || ' ' || j.attempts || ' ' || (a.feedback = 'PENDING') from jobs j join answers a on a.id = j.answer_id where a.question_id = $1"; }

echo recording >"$WORK/answer.webm"
SESSION=$(sql "select id from sessions limit 1")
mapfile -t QUESTIONS < <(sql "select id from questions where text in ('Question 8', 'Question 9', 'Question 10') order by id")
TOKEN=$(cd BE && python -c "from app.core.security import create_access_token; print(create_access_token(data={'sub': 'queue@example.invalid'}))" | tail -1)

start_server
touch "$WORK/slow"
same "the response is the one the frontend knows" "$(record "${QUESTIONS[0]}")" '{"text":"Đang xử lý..."}'
recogniser_started 1
same "the job is running" "$(sql "$(state "${QUESTIONS[0]}")")" "running 1 true"
kill -9 "$server_pid"; wait "$server_pid" 2>/dev/null || true
stop_recogniser
same "after kill -9 the job is still recorded" "$(sql "$(state "${QUESTIONS[0]}")")" "running 1 true"
rm "$WORK/slow"
# Do not wait a full minute for the lease.
sql "update jobs set available_at = now() where status = 'running'"
start_server
wait_for "the next process finishes the job" "done 2 false" "$(state "${QUESTIONS[0]}")"
same "one answer" "$(sql "select count(*) from answers where question_id = ${QUESTIONS[0]}")" 1
same "one follow-up" "$(sql "select count(*) from interview_follow_ups f join answers a on a.id = f.parent_answer_id where a.question_id = ${QUESTIONS[0]}")" 1
same "the transcript is stored" "$(sql "select answer_text from answers where question_id = ${QUESTIONS[0]}")" "I built a payment service in Python with a durable queue"

echo "== SIGTERM in the middle of a job =="
touch "$WORK/slow"
record "${QUESTIONS[1]}" >/dev/null
recogniser_started 3
kill -TERM "$server_pid"
wait_for "SIGTERM releases the job and gives the attempt back" "queued 0 true" "$(state "${QUESTIONS[1]}")"
# systemd signals the whole service; here the recogniser has to be stopped by hand.
stop_recogniser
wait "$server_pid" 2>/dev/null || true
rm "$WORK/slow"
start_server
wait_for "the next process finishes it" "done 1 false" "$(state "${QUESTIONS[1]}")"

echo "== typed answer =="
type_answer() {
  curl --max-time 30 -s -o /dev/null -w '%{http_code}' -X POST -H "$ORIGIN" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
    -d "{\"question_id\": ${QUESTIONS[2]}, \"answer_text\": \"I used a queue in Postgres to keep jobs safe\"}" "$BASE/api/sessions/$SESSION/answers"
}
same "typed answer accepted" "$(type_answer)" 200
wait_for "typed answer scored" "done 1 false" "$(state "${QUESTIONS[2]}")"
open_session() { curl --max-time 30 -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $TOKEN" "$BASE/api/sessions/$SESSION"; }
# The app stores a question set with every new session; old sessions can lack one and take another query.
same "a session without a question set loads" "$(open_session)" 200
sql "insert into session_question_sets (session_id, question_id, position) select '$SESSION', id, row_number() over (order by id) from questions"
same "a session with its question set loads" "$(open_session)" 200

echo "== score source of a follow-up =="
api() { curl --max-time 30 -s -H "$ORIGIN" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' "$@"; }
FOLLOWED=$(sql "select id from answers where question_id = ${QUESTIONS[0]}")
follow_up_source() { python -c 'import json, sys; print(json.load(sys.stdin).get("follow_up_score_source"))'; }
same "a follow-up answer returns its source" "$(api -d '{"answer_text": "Too short"}' "$BASE/api/sessions/$SESSION/answers/$FOLLOWED/submit-follow-up" | follow_up_source)" guard
same "the follow-up source is stored" "$(sql "select score_source from interview_follow_ups where parent_answer_id = '$FOLLOWED'")" guard
same "the session returns a source for every scored answer" \
  "$(api "$BASE/api/sessions/$SESSION" | python -c 'import json, sys; print(sum(a["score_source"] is None and a["feedback"] not in ("", "PENDING") for a in json.load(sys.stdin)["answers"]))')" 0
same "the telemetry overview loads" "$(api -o /dev/null -w '%{http_code}' "$BASE/api/sessions/telemetry/overview")" 200
same "recordings were stored where the script looks" "$(test -d "$ROOT/private_uploads/interview-jobs" && echo yes || echo no)" yes
same "no recording is left behind" "$(find "$ROOT/private_uploads/interview-jobs" -type f | wc -l | tr -d ' ')" 0

kill "$server_pid"; wait "$server_pid" 2>/dev/null || true
if grep -qE "PostgresSyntaxError|Undefined|Answer queue unavailable|Orphan recording cleanup failed|lease not renewed" "$LOG"; then
  grep -E "PostgresSyntaxError|Undefined|queue unavailable|cleanup failed|not renewed" "$LOG" | head -20
  fail "the server log has queue errors"
fi
exit $failed
