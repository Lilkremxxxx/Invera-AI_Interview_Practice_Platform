import asyncio
import os
import sys
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "BE"))

import app.api.endpoints.sessions as sessions_module
import app.main
from app.core.config import settings

from app.db.session import get_db

client = TestClient(app.main.app, raise_server_exceptions=False)
GOOD = "https://invera.pp.ua"
COOKIE = {"Cookie": "invera_session=x"}


@pytest.fixture(autouse=True)
def _fake_db():
    class Db:
        async def fetchrow(self, *a, **k):
            return None

        async def fetch(self, *a, **k):
            return []

        async def execute(self, *a, **k):
            return "OK"

    async def override():
        yield Db()

    # client.app, not app.main.app: test_main_startup reloads app.main and replaces that object.
    client.app.dependency_overrides[get_db] = override
    yield
    client.app.dependency_overrides.pop(get_db, None)


def _logout(**headers):
    return client.post("/api/auth/logout", headers=headers)


def test_cookie_post_from_foreign_origin_is_rejected():
    assert _logout(**COOKIE, Origin="https://evil.example").status_code == 403


def test_cookie_post_from_allowed_origin_passes():
    assert GOOD in settings.cors_allowed_origins
    assert _logout(**COOKIE, Origin=GOOD).status_code == 200


def test_cookie_post_without_origin_or_referer_is_rejected():
    assert _logout(**COOKIE).status_code == 403


def test_cookie_post_with_allowed_referer_passes():
    assert _logout(**COOKIE, Referer=f"{GOOD}/app").status_code == 200


def test_post_without_cookie_and_without_origin_passes():
    assert _logout().status_code == 200


def test_login_post_from_foreign_origin_without_cookie_is_rejected():
    data = {"username": "u@example.com", "password": "x"}
    assert client.post("/api/auth/login", data=data, headers={"Origin": "https://evil.example"}).status_code == 403
    assert client.post("/api/auth/login", data=data, headers={"Origin": GOOD}).status_code != 403


def test_rejection_carries_security_headers():
    res = _logout(**COOKIE, Origin="https://evil.example")
    assert res.status_code == 403 and res.headers["X-Frame-Options"] == "DENY"


def test_payos_webhook_with_origin_is_exempt_from_csrf_guard():
    res = client.post("/api/billing/payos/webhook", json={}, headers={"Origin": "https://pay.payos.vn"})
    assert res.status_code != 403


def test_payos_webhook_without_cookie_is_not_blocked():
    assert client.post("/api/billing/payos/webhook", json={}).status_code != 403


def test_split_csv_strips_trailing_slash():
    from app.core.config import _split_csv

    assert _split_csv("https://a.example/, https://b.example") == ["https://a.example", "https://b.example"]


def _ws(cookies, origin=None, query=None):
    headers = {"origin": origin} if origin else {}
    return SimpleNamespace(cookies=cookies, headers=headers, query_params=query or {})


def test_ws_accepts_cookie_with_allowed_origin(monkeypatch):
    from app.core.security import create_access_token

    async def fake_load(db, email, *, token_version):
        return email

    monkeypatch.setattr(sessions_module, "_load_user_out_by_email", fake_load)
    ws = _ws({"invera_session": create_access_token({"sub": "u@example.com"})}, origin=GOOD)
    assert asyncio.run(sessions_module._authenticate_ws_user(ws, None)) == "u@example.com"


def test_ws_rejects_foreign_origin_and_query_token():
    from app.core.security import create_access_token

    tok = create_access_token({"sub": "u@example.com"})
    for ws in (_ws({"invera_session": tok}, origin="https://evil.example"), _ws({}, origin=GOOD, query={"token": tok})):
        with pytest.raises(HTTPException) as exc:
            asyncio.run(sessions_module._authenticate_ws_user(ws, None))
        assert exc.value.status_code == 401


def test_ws_foreign_origin_has_distinct_detail():
    from app.core.security import create_access_token

    ws = _ws({"invera_session": create_access_token({"sub": "u@example.com"})}, origin="https://evil.example")
    with pytest.raises(HTTPException) as exc:
        asyncio.run(sessions_module._authenticate_ws_user(ws, None))
    assert exc.value.detail == "Invalid origin."
