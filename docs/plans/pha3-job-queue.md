# Durable queue for answer jobs (plan item 3.6)

Transcribing and scoring an answer runs in FastAPI `BackgroundTasks`, so a restart loses the job and the answer stays
`PENDING` forever. This replaces it with a `jobs` table in the PostgreSQL we already run and a worker inside the same
process. No new dependency.

## Files

| File | Change |
|---|---|
| `BE/migrations/027_create_jobs.sql` | new table and one partial index |
| `BE/app/services/job_queue.py` | new: enqueue, claim, heartbeat, retry, fail, release, worker loop, stored recordings |
| `BE/app/api/endpoints/sessions.py` | the three `add_task` calls enqueue instead; the three background functions become one `run_answer_job` |
| `BE/app/main.py` | start the worker after the migrations, stop it before the pool closes |
| `BE/app/services/account_deletion.py` | also delete recordings that are still waiting |
| `tests/backend/`, `tests/smoke/queue_postgres.sh`, `.github/workflows/ci.yml` | tests |

`interview_stt.py` does not change: `_remove_stale_temp_entries` only looks inside `tmp/interview-stt`, and waiting
recordings are stored in `private_uploads/interview-jobs/<user id>/`.

## Table

One row per answer. `answer_id` is the primary key (`ON DELETE CASCADE`), so the table cannot grow past `answers` and an
answer can never have two live jobs.

| Column | Meaning |
|---|---|
| `kind` | `voice`, `video` or `text` |
| `payload` | `language`, `feedback_language`, `force_feedback_language`, `audio_file` (relative path). Never text or audio |
| `dedupe_key` | SHA-256 of the submitted content and the payload options |
| `status` | `queued`, `running`, `done`, `failed` |
| `attempts` | counted when a job is claimed, so a job that kills the process is counted too |
| `available_at` | queued: not before this time. running: end of the lease |
| `run_id` | new UUID for every claim; a run may only write while the row still has its `run_id` |

The answer text and the telemetry are already in the `answers` row; the job reads them there.

## States

```
enqueue -> queued -> running -> done
              ^         |
              |         +- unexpected error, attempts < 3 -> queued, available_at = now + 15 s * attempts
              |         +- shutdown                       -> queued at once, attempt given back
              |         +- process died, lease expired    -> claimed again
              |         +- attempts used up               -> failed, answer gets "Lỗi xử lý."
              +- new submission for the same answer with different content (any state)
```

- **Claim:** one short `UPDATE ... WHERE answer_id = (SELECT ... FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING`. No lock or
  connection is held while the job waits for speech recognition. Lease 60 s, renewed every 20 s.
- **Lanes:** typed answers run `DEEPSEEK_SCORING_CONCURRENCY` at a time (default 3). Recordings have
  `INTERVIEW_STT_CONCURRENCY` + `DEEPSEEK_SCORING_CONCURRENCY` slots (default 1 + 3), but only
  `INTERVIEW_STT_CONCURRENCY` of them recognise speech at once, so slow scoring does not hold up the next transcription.
- **Upload limit (503 at 8):** counts only recordings uploaded since this process started that are waiting for or in
  their first run. Retries and recovered work do not count, because the live frontend drops a recording that gets a 503.
- **What is retried:** only what ends in "Lỗi xử lý." today, plus a converter or recogniser killed by a signal (that is
  what systemd does to them on a restart). Any other speech error is stored as "[Lỗi STT]" with the source "error": it is not
  scored and gets no follow-up. Scoring errors keep their current visible result.
- **Re-run:** if the answer already has its score, recognition and scoring are skipped and only a missing follow-up is
  generated.
- **Enqueue:** the answer reset and the job are one transaction, with the session row locked so a double click cannot
  insert two answers. Same content while a job is active: ignored. Different content: replaces the job, and the old run
  loses its `run_id`: it can write neither the answer nor a follow-up. An empty text never replaces an active recording,
  because the frontend sends both when the time is up.
- **Lock order:** session, answer, job, everywhere.
- **Shutdown:** stop claiming, wait 10 s, then release what is still running.

## Rollback

Let the queue drain first: no rows in `jobs` with status `queued` or `running`. The previous code ignores the table, so
answers still queued stay `PENDING`. If the code is rolled forward again later, an old recording that is still queued
would be transcribed onto whatever `PENDING` answer the question has by then.

## Out of scope

- Session report generation (`_schedule_session_report_generation`) stays in memory; the next `GET` already restarts it.
  One guard is added: it must not write a report while an answer of the session is still in the queue.
- Repairing answers that earlier crashes already left `PENDING`.
- More than one uvicorn worker, metrics, an admin page, a general task framework.
