import os

# Tests sign real JWTs; PyJWT refuses an empty HMAC key, and CI has no BE/.env.
os.environ.setdefault("SECRET_KEY", "test-only-secret-key-not-used-anywhere-else-0123456789")
