-- Migration 028: Where each score came from. The values are listed at ScoreSource in BE/app/services/scoring.py.
-- NULL: not scored yet, or scored before this migration. No default and no CHECK, so no row is read or rewritten.
ALTER TABLE answers ADD COLUMN IF NOT EXISTS score_source TEXT;
ALTER TABLE interview_follow_ups ADD COLUMN IF NOT EXISTS score_source TEXT;
