import os
import re
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "BE"))

from app.core.config import settings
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


FRONTEND = Path(__file__).parents[2] / "FE"
SELF_HOSTED_MARKER = '<meta name="invera-assets" content="self-hosted" />'
MEDIAPIPE_WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.8/wasm/"
MEDIAPIPE_MODELS = "https://storage.googleapis.com/mediapipe-models/"
STRICT_CSP = {
    "default-src": {"'self'"},
    "script-src": {"'self'", "'wasm-unsafe-eval'", "https://static.cloudflareinsights.com"},
    "style-src": {"'self'", "'unsafe-inline'"},
    "font-src": {"'self'"},
    "connect-src": {"'self'", "wss://invera.pp.ua", "https://cloudflareinsights.com"},
    "object-src": {"'none'"},
    "base-uri": {"'self'"},
    "form-action": {"'self'"},
    "frame-ancestors": {"'none'"},
}


@pytest.fixture
def dist(monkeypatch, tmp_path):
    monkeypatch.setitem(vars(settings), "frontend_dist_dir", tmp_path)  # a cached property of a frozen dataclass
    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text(f"<head>{SELF_HOSTED_MARKER}</head>", encoding="utf-8")
    return tmp_path


def _csp(path="/healthz"):
    header = TestClient(app).get(path).headers["Content-Security-Policy"]
    return {name: set(sources) for name, *sources in (d.split() for d in header.split(";"))}


def test_csp_allows_only_the_sources_the_frontend_loads(dist):
    assert _csp() == _csp("/") == _csp("/app/interview/1") == STRICT_CSP


def test_a_build_that_still_needs_the_cdns_keeps_the_policy_it_runs_under(dist):
    (dist / "index.html").write_text("<head></head>", encoding="utf-8")
    assert _csp("/app/interview/1") == STRICT_CSP | {
        "script-src": STRICT_CSP["script-src"] | {MEDIAPIPE_WASM},
        "style-src": STRICT_CSP["style-src"] | {"https://fonts.googleapis.com"},
        "font-src": STRICT_CSP["font-src"] | {"https://fonts.gstatic.com"},
        "connect-src": STRICT_CSP["connect-src"] | {MEDIAPIPE_WASM, MEDIAPIPE_MODELS},
    }
    assert _csp() == STRICT_CSP


def _blocked_urls(source):
    """Absolute URLs in the text that the strict policy allows in no directive."""
    allowed = {value for sources in STRICT_CSP.values() for value in sources if value.startswith("https://")}
    urls = re.findall(r"""(?:https?:)?//[\w-]+(?:\.[\w-]+)+[^\s'"`)]*""", source)
    return [url for url in urls if not any(f"{url}/".startswith(f"{host}/") for host in allowed)]


def test_the_files_that_load_models_and_fonts_name_no_url_the_csp_blocks():
    hook = (FRONTEND / "src/components/interview/telemetry/use-mediapipe-models.ts").read_text(encoding="utf-8")
    index = (FRONTEND / "index.html").read_text(encoding="utf-8")
    css = (FRONTEND / "src/index.css").read_text(encoding="utf-8")
    assert hook.count(".task?url'") == 2 and hook.count(".wasm?url'") == 2 and css.count(".woff2')") == 5
    for source in (hook, index, css):
        assert _blocked_urls(source) == []
    assert SELF_HOSTED_MARKER in index  # without it the backend keeps the old policy


@pytest.mark.parametrize("quoted", ["'%s'", '"%s"', "`%s`", "url(%s)"])
@pytest.mark.parametrize("url", [f"{MEDIAPIPE_WASM}x.js", f"{MEDIAPIPE_MODELS}x.task", "//fonts.gstatic.com/x.woff2"])
def test_the_url_scan_finds_a_cdn_however_it_is_quoted(quoted, url):
    assert _blocked_urls(quoted % url) == [url]
    assert _blocked_urls(quoted % "https://static.cloudflareinsights.com/beacon.min.js") == []


@pytest.mark.parametrize(("name", "content_type"), [
    ("vision-abc.wasm", "application/wasm"),  # any other type and the browser cannot compile it while it downloads
    ("face-abc.task", "application/octet-stream"),
    ("inter-abc.woff2", "font/woff2"),
])
def test_hashed_assets_have_a_type_and_are_cached_for_good(dist, name, content_type):
    (dist / "assets" / name).write_bytes(b"x")
    res = TestClient(app).get(f"/assets/{name}")
    assert res.headers["Content-Type"] == content_type
    assert res.headers["Cache-Control"] == "public, max-age=31536000, immutable"


def test_only_hashed_assets_are_cached_for_good(dist):
    (dist / "favicon.svg").write_text("<svg/>", encoding="utf-8")
    client = TestClient(app)
    for path in ("/", "/favicon.svg", "/app/interview/1"):
        assert "Cache-Control" not in client.get(path).headers, path


def test_a_missing_model_is_a_404_not_the_index_page(dist):
    res = TestClient(app).get("/assets/face_landmarker-gone.task")
    assert res.status_code == 404
    assert SELF_HOSTED_MARKER not in res.text and "Cache-Control" not in res.headers


def test_docs_pages_keep_a_policy_swagger_can_run_under(monkeypatch):
    monkeypatch.setattr(app, "docs_url", "/healthz")  # docs are off by default, so borrow a live route
    csp = _csp()
    assert "script-src" not in csp and "default-src" not in csp
    assert csp["frame-ancestors"] == csp["object-src"] == {"'none'"}
