import os
import re
import sys
from pathlib import Path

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


MEDIAPIPE_WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.8/wasm/"
MEDIAPIPE_MODELS = "https://storage.googleapis.com/mediapipe-models/"


def _csp(path="/healthz"):
    header = TestClient(app).get(path).headers["Content-Security-Policy"]
    return {name: set(sources) for name, *sources in (d.split() for d in header.split(";"))}


def test_csp_allows_only_the_sources_the_frontend_loads():
    assert _csp() == {
        "default-src": {"'self'"},
        "script-src": {"'self'", "'wasm-unsafe-eval'", MEDIAPIPE_WASM, "https://static.cloudflareinsights.com"},
        "style-src": {"'self'", "'unsafe-inline'", "https://fonts.googleapis.com"},
        "font-src": {"'self'", "https://fonts.gstatic.com"},
        "connect-src": {
            "'self'", "wss://invera.pp.ua", MEDIAPIPE_WASM, MEDIAPIPE_MODELS, "https://cloudflareinsights.com",
        },
        "object-src": {"'none'"},
        "base-uri": {"'self'"},
        "form-action": {"'self'"},
        "frame-ancestors": {"'none'"},
    }


def test_csp_covers_every_mediapipe_url_in_the_frontend():
    source = Path(__file__).parents[2] / "FE/src/components/interview/telemetry/use-mediapipe-models.ts"
    urls = re.findall(r"'(https://[^']+)'", source.read_text(encoding="utf-8"))
    csp = _csp()
    assert len(urls) == 3
    for url in urls:
        assert any(f"{url}/".startswith(allowed) for allowed in csp["connect-src"]), url
        if "jsdelivr" in url:
            assert any(f"{url}/".startswith(allowed) for allowed in csp["script-src"]), url


def test_docs_pages_keep_a_policy_swagger_can_run_under(monkeypatch):
    monkeypatch.setattr(app, "docs_url", "/healthz")  # docs are off by default, so borrow a live route
    csp = _csp()
    assert "script-src" not in csp and "default-src" not in csp
    assert csp["frame-ancestors"] == csp["object-src"] == {"'none'"}
