import os
import sys
import uuid
from datetime import datetime, timedelta, timezone

import pytest

from types import SimpleNamespace

from fastapi import FastAPI
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "BE"))

import app.api.endpoints.auth as auth_module
from app.api.endpoints.auth import router as auth_router
from app.db.session import get_db


class FakeDb:
    def __init__(self, user_row):
        self.user_row = user_row
        self.executed: list[str] = []

    async def fetchrow(self, query, *params):
        if "FROM users" in query:
            return self.user_row
        return None

    async def execute(self, query, *params):
        self.executed.append(" ".join(query.split()))
        return "OK"


@pytest.fixture(autouse=True)
def _reset_failures():
    auth_module._failures.clear()


def _client(user_row, db: FakeDb | None = None) -> TestClient:
    app = FastAPI()
    app.include_router(auth_router, prefix="/api/auth")
    db = db or FakeDb(user_row)

    async def override_db():
        yield db

    app.dependency_overrides[get_db] = override_db
    return TestClient(app)


def test_verify_email_never_issues_token_for_already_verified_account():
    user_row = {
        "id": uuid.uuid4(),
        "email": "admin@example.com",
        "created_at": None,
        "is_admin": True,
        "email_verified": True,
        "verification_code": None,
        "verification_code_expires": None,
    }
    res = _client(user_row).post(
        "/api/auth/verify-email", json={"email": "admin@example.com", "code": "000000"}
    )
    body = res.json()
    assert res.status_code == 200
    assert body["verified"] is True
    assert body.get("access_token") is None
    assert body.get("is_admin") is False
    assert "set-cookie" not in res.headers


def _unverified_row():
    return {
        "id": uuid.uuid4(),
        "email": "u@example.com",
        "created_at": None,
        "is_admin": False,
        "email_verified": False,
        "verification_code": "123456",
        "verification_code_expires": datetime.now(timezone.utc) + timedelta(minutes=5),
        "token_version": 0,
        "password_hash": "x",
        "provider": "local",
    }


def test_verify_email_wrong_code_5_times_burns_the_code():
    db = FakeDb(_unverified_row())
    client = _client(None, db)
    for i in range(5):
        res = client.post("/api/auth/verify-email", json={"email": "u@example.com", "code": "000000"})
        assert res.status_code == 400
        burned = any("verification_code = NULL" in q for q in db.executed)
        assert burned == (i == 4)
    assert "quá nhiều lần" in res.json()["detail"]


def test_login_unknown_email_looks_like_wrong_password(monkeypatch):
    row = {"id": uuid.uuid4(), "email": "u@example.com", "password_hash": "h", "provider": "local", "email_verified": True}

    class Db(FakeDb):
        async def fetchrow(self, query, *params):
            if "password_hash, provider, email_verified, token_version FROM users" in query:
                return self.user_row if params[0] == "u@example.com" else None
            return None

    monkeypatch.setattr(auth_module, "verify_password", lambda p, h: False)
    client = _client(row, Db(row))
    wrong_pw = client.post("/api/auth/login", data={"username": "u@example.com", "password": "bad"})
    unknown = client.post("/api/auth/login", data={"username": "nobody@example.com", "password": "bad"})
    assert wrong_pw.status_code == unknown.status_code == 401
    assert wrong_pw.json() == unknown.json()


def test_login_rate_limited_after_10_failures(monkeypatch):
    monkeypatch.setattr(auth_module, "verify_password", lambda p, h: False)
    client = _client(None)
    codes = [
        client.post("/api/auth/login", data={"username": "a@example.com", "password": "bad"}).status_code
        for _ in range(12)
    ]
    assert codes[:10] == [401] * 10
    assert codes[10] == 429


class _OAuthDb(FakeDb):
    async def fetchrow(self, query, *params):
        if "SELECT id, email, is_admin, email_verified FROM users" in query:
            return self.user_row
        return None

    async def fetchval(self, query, *params):
        return 0  # UPDATE ... RETURNING token_version


@pytest.mark.parametrize("verified", [False, True])
def test_oauth_login_takeover_resets_credentials_only_when_unverified(verified):
    import asyncio

    row = {"id": uuid.uuid4(), "email": "u@example.com", "is_admin": False, "email_verified": verified}
    db = _OAuthDb(row)
    asyncio.run(auth_module.process_oauth_login(db, "u@example.com", "google", "gid"))
    reset = any("password_hash" in q and "reset_token = NULL" in q for q in db.executed)
    assert reset is (not verified)


class _FakeResp:
    def __init__(self, status_code, data):
        self.status_code, self._data = status_code, data

    def json(self):
        return self._data


class _FakeHttp:
    verified = True

    def __init__(self, *a, **k):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *a):
        return False

    async def post(self, *a, **k):
        return _FakeResp(200, {"access_token": "g"})

    async def get(self, *a, **k):
        return _FakeResp(200, {"email": "u@example.com", "id": "gid", "verified_email": self.verified})


def _callback(monkeypatch, verified, state="login.n1", cookie="oauth_state=n1"):
    _FakeHttp.verified = verified
    monkeypatch.setattr(auth_module.httpx, "AsyncClient", _FakeHttp)

    async def fake_login(*a, **k):
        return "jwt-secret"

    monkeypatch.setattr(auth_module, "process_oauth_login", fake_login)
    return _client(None).get(
        f"/api/auth/oauth/google/callback?code=c&state={state}",
        headers={"Cookie": cookie} if cookie else {},
        follow_redirects=False,
    )


def test_google_callback_sets_cookie_not_url(monkeypatch):
    res = _callback(monkeypatch, True)
    loc = res.headers["location"]
    assert loc.endswith("/oauth/callback") and "jwt-secret" not in loc
    cookies = " ".join(res.headers.get_list("set-cookie"))
    assert "invera_session=jwt-secret" in cookies
    assert 'oauth_state=""' in cookies or "oauth_state=;" in cookies


def test_google_signup_callback_uses_signup_flow(monkeypatch):
    calls = []

    async def fake_signup(*a, **k):
        calls.append("signup")
        return {"action": "login", "access_token": "jwt-signup"}

    monkeypatch.setattr(auth_module, "process_oauth_signup", fake_signup)
    res = _callback(monkeypatch, True, state="signup.n1")
    assert calls == ["signup"]
    assert "invera_session=jwt-signup" in " ".join(res.headers.get_list("set-cookie"))


def test_google_callback_without_code_redirects_with_error_and_clears_state():
    res = _client(None).get(
        "/api/auth/oauth/google/callback?error=access_denied", follow_redirects=False
    )
    assert res.status_code == 302 and "oauth_error" in res.headers["location"]
    assert "oauth_state" in " ".join(res.headers.get_list("set-cookie"))


def test_google_callback_rejects_unverified_google_email(monkeypatch):
    loc = _callback(monkeypatch, False).headers["location"]
    assert "jwt-secret" not in loc


def test_verify_email_correct_code_after_failures_succeeds_and_clears_counter(monkeypatch):
    row = _unverified_row()

    async def fake_load(db, email):
        return SimpleNamespace(is_admin=False, is_primary_admin=False)

    async def noop(*a, **k):
        return False

    monkeypatch.setattr(auth_module, "_load_user_out_by_email", fake_load)
    monkeypatch.setattr(auth_module, "_activate_admin_invite_if_needed", noop)
    monkeypatch.setattr(auth_module, "_ensure_primary_admin_privilege", noop)
    db = FakeDb(row)
    client = _client(None, db)
    for _ in range(3):
        assert client.post("/api/auth/verify-email", json={"email": "u@example.com", "code": "000000"}).status_code == 400
    assert auth_module._failures.get("verify:u@example.com")
    res = client.post("/api/auth/verify-email", json={"email": "u@example.com", "code": "123456"})
    assert res.status_code == 200 and "access_token" not in res.json()
    assert "invera_session=" in res.headers["set-cookie"]
    assert "verify:u@example.com" not in auth_module._failures
    assert any("email_verified = TRUE" in q for q in db.executed)


def test_login_success_after_failures_clears_counter(monkeypatch):
    row = {"id": uuid.uuid4(), "email": "u@example.com", "password_hash": "h", "provider": "local", "email_verified": True, "token_version": 0}

    class Db(FakeDb):
        async def fetchrow(self, query, *params):
            return self.user_row if "FROM users" in query else None

    ok = {"v": False}
    monkeypatch.setattr(auth_module, "verify_password", lambda p, h: ok["v"])
    client = _client(row, Db(row))
    for _ in range(9):
        assert client.post("/api/auth/login", data={"username": "u@example.com", "password": "x"}).status_code == 401
    ok["v"] = True
    res = client.post("/api/auth/login", data={"username": "u@example.com", "password": "x"})
    assert res.status_code == 200 and res.json() == {"ok": True}
    assert "login:u@example.com" not in auth_module._failures
    ok["v"] = False  # counter reset: 9 more failures still 401, not 429
    for _ in range(9):
        assert client.post("/api/auth/login", data={"username": "u@example.com", "password": "x"}).status_code == 401


def test_oauth_signup_linking_unverified_user_neutralizes_credentials(monkeypatch):
    import asyncio

    class Db(FakeDb):
        async def fetchrow(self, query, *params):
            if "FROM users" in query:
                return {**self.user_row, "verification_code_sent_at": datetime.now(timezone.utc)}
            return None

    async def noop(*a, **k):
        return False

    monkeypatch.setattr(auth_module, "_activate_admin_invite_if_needed", noop)
    monkeypatch.setattr(auth_module, "_ensure_primary_admin_privilege", noop)
    row = {"id": uuid.uuid4(), "email": "u@example.com", "is_admin": False, "email_verified": False}
    db = Db(row)
    out = asyncio.run(auth_module.process_oauth_signup(db, "u@example.com", "google", "gid"))
    assert out["action"] == "verify"
    assert any("password_hash" in q and "reset_token = NULL" in q for q in db.executed)


def test_verify_email_lockout_holds_even_for_correct_code():
    # FakeDb keeps returning the stored code, like requests racing the burn or a fresh resend.
    client = _client(None, FakeDb(_unverified_row()))
    for _ in range(5):
        client.post("/api/auth/verify-email", json={"email": "u@example.com", "code": "000000"})
    res = client.post("/api/auth/verify-email", json={"email": "u@example.com", "code": "123456"})
    assert res.status_code == 400
    assert "quá nhiều lần" in res.json()["detail"]


def test_register_rejects_short_password():
    res = _client(None).post("/api/auth/register", json={"email": "n@example.com", "password": "short"})
    assert res.status_code == 422


def test_forgot_password_sends_at_most_3_emails_per_hour(monkeypatch):
    sent = []

    async def fake_send(email, link):
        sent.append(email)

    monkeypatch.setattr(auth_module, "send_password_reset_email", fake_send)
    row = {"id": uuid.uuid4(), "email": "u@example.com", "provider": "local"}
    client = _client(row)
    replies = [client.post("/api/auth/forgot-password", json={"email": "u@example.com"}).json() for _ in range(5)]
    assert len(sent) == 3
    assert all(r == replies[0] for r in replies)  # same answer, so the limit leaks nothing


def test_get_current_user_reads_cookie_then_bearer(monkeypatch):
    import asyncio
    from fastapi import HTTPException

    async def fake_load(db, email, *, token_version):
        return email

    monkeypatch.setattr(auth_module, "_load_user_out_by_email", fake_load)
    tok = auth_module.create_access_token({"sub": "u@example.com"})

    def call(cookies, bearer):
        return asyncio.run(
            auth_module.get_current_user(request=SimpleNamespace(cookies=cookies), db=None, bearer=bearer)
        )

    assert call({"invera_session": tok}, None) == "u@example.com"
    assert call({}, tok) == "u@example.com"
    with pytest.raises(HTTPException) as exc:
        call({}, None)
    assert exc.value.status_code == 401


def test_logout_clears_cookie():
    res = _client(None).post("/api/auth/logout")
    cookie = res.headers["set-cookie"].lower()
    assert res.status_code == 200 and res.json() == {"ok": True}
    assert "invera_session=" in cookie and "max-age=0" in cookie


def test_google_login_sets_state_cookie_matching_state(monkeypatch):
    import dataclasses

    monkeypatch.setattr(auth_module, "settings", dataclasses.replace(auth_module.settings, google_client_id="cid"))
    res = _client(None).get("/api/auth/oauth/google?mode=signup")
    cookie = res.headers["set-cookie"].lower()
    nonce = res.headers["set-cookie"].split("oauth_state=")[1].split(";")[0]
    assert nonce and f"state=signup.{nonce}" in res.json()["url"]
    for part in ("httponly", "secure", "samesite=lax", "path=/", "max-age=600"):
        assert part in cookie


@pytest.mark.parametrize("cookie,state", [(None, "login.n1"), ("oauth_state=other", "login.n1"), ("oauth_state=n1", "login")])
def test_google_callback_rejects_missing_or_wrong_state(monkeypatch, cookie, state):
    res = _callback(monkeypatch, True, state=state, cookie=cookie)
    assert "jwt-secret" not in res.headers["location"]
    assert "invera_session" not in " ".join(res.headers.get_list("set-cookie"))
    assert "oauth_state" in " ".join(res.headers.get_list("set-cookie"))
