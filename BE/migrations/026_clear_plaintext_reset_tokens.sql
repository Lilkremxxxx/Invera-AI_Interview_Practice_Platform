-- Migration 026: Reset tokens are now stored as SHA-256 hex (64 chars); drop the plaintext ones (43 chars)
UPDATE users
SET reset_token = NULL, reset_token_expires = NULL
WHERE length(reset_token) <> 64;
