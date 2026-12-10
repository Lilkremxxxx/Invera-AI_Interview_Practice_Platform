import os
import sys

from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "BE"))

from app.main import app


def test_responses_carry_security_headers():
    res = TestClient(app).get("/healthz")
    h = res.headers
    assert h["X-Frame-Options"] == "DENY"
    assert h["X-Content-Type-Options"] == "nosniff"
    assert h["Referrer-Policy"] == "strict-origin-when-cross-origin"
    assert "max-age=" in h["Strict-Transport-Security"]
    csp = h["Content-Security-Policy"]
    assert "frame-ancestors 'none'" in csp and "object-src 'none'" in csp
    assert "camera=(self)" in h["Permissions-Policy"]
    assert "X-Process-Time" not in h
