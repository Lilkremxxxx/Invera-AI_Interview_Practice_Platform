-- Migration 025: Session JWTs carry this number; bumping it revokes every token issued before
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;
