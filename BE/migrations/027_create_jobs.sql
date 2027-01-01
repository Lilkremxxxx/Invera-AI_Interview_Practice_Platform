-- Migration 027: Durable queue for answer transcription and scoring, one row per answer (see docs/plans/pha3-job-queue.md)
CREATE TABLE IF NOT EXISTS jobs (
    answer_id UUID PRIMARY KEY REFERENCES answers(id) ON DELETE CASCADE,
    kind VARCHAR(10) NOT NULL CHECK (kind IN ('voice', 'video', 'text')),
    payload JSONB NOT NULL,
    dedupe_key VARCHAR(64) NOT NULL,
    status VARCHAR(10) NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'done', 'failed')),
    attempts INTEGER NOT NULL DEFAULT 0,
    -- queued: do not run before this time; running: end of the lease
    available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    run_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jobs_active ON jobs(available_at) WHERE status IN ('queued', 'running');
