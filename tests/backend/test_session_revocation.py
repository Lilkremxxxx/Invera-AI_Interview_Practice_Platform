import asyncio
import os
import sys
import uuid
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "BE"))

import app.api.endpoints.auth as auth_module
import app.api.endpoints.sessions as sessions_module
from app.core.security import create_access_token
from app.db.session import get_db

EMAIL = "u@example.com"


class FakeDb:
    """One user row; applies the token_version bumps the endpoints send."""

    def __init__(self, **overrides):
        self.reads = 0
        self.row = {
            "id": uuid.UUID("11111111-1111-1111-1111-111111111111"),
            "email": EMAIL,
            "created_at": datetime.now(timezone.utc),
            "full_name": "U",
            "is_admin": False,
            "email_verified": True,
            "provider": "local",
            "password_hash": "h",
            "verification_code": None,
            "verification_code_expires": None,
            "reset_token_expires": datetime.now(timezone.utc) + timedelta(minutes=30),
            "plan_tier": "free_trial",
            "plan_status": "active",
            "plan_billing_period": None,
            "plan_started_at": None,
            "plan_expires_at": None,
            "avatar_path": None,
            "resume_path": None,
            "resume_filename": None,
            "additional_sessions": 0,
            "token_version": 0,
            **overrides,
        }

    def _update(self, query, params):
        if "token_version = token_version + 1" in query:
            if "AND token_version = $2" in query and params != (self.row["email"], self.row["token_version"]):
                return
            self.row["token_version"] += 1

    async def fetchrow(self, query, *params):
        if "FROM users" in query:
            self.reads += 1
            return dict(self.row)
        return None

    async def fetchval(self, query, *params):
        if "COUNT(*)" in query:
            return 0
        self._update(query, params)
        return self.row["token_version"]

    async def execute(self, query, *params):
        self._update(query, params)
        return "OK"


@pytest.fixture(autouse=True)
def _reset(monkeypatch):
    auth_module._failures.clear()
    monkeypatch.setattr(auth_module, "verify_password", lambda p, h: p == "secret")


def _client(db) -> TestClient:
    app = FastAPI()
    app.include_router(auth_module.router, prefix="/api/auth")

    async def override_db():
        yield db

    app.dependency_overrides[get_db] = override_db
    return TestClient(app)


def _cookie(token):
    return {"Cookie": f"invera_session={token}"}


def _login(client) -> str:
    res = client.post("/api/auth/login", data={"username": EMAIL, "password": "secret"})
    assert res.status_code == 200
    return res.headers["set-cookie"].split("invera_session=")[1].split(";")[0]


def _me(client, token) -> int:
    return client.get("/api/auth/me", headers=_cookie(token)).status_code


def _ws_auth(db, token):
    ws = SimpleNamespace(
        cookies={"invera_session": token},
        headers={"origin": sessions_module.settings.cors_allowed_origins[0]},
    )
    return asyncio.run(sessions_module._authenticate_ws_user(ws, db))


def test_logout_revokes_every_token_and_next_login_works():
    client = _client(FakeDb())
    laptop, phone = _login(client), _login(client)
    assert _me(client, laptop) == _me(client, phone) == 200
    assert client.post("/api/auth/logout", headers=_cookie(laptop)).status_code == 200
    assert _me(client, laptop) == _me(client, phone) == 401
    assert _me(client, _login(client)) == 200


def test_password_reset_revokes_existing_token():
    client = _client(FakeDb())
    stolen = _login(client)
    res = client.post("/api/auth/reset-password", json={"token": "t", "new_password": "new-secret"})
    assert res.status_code == 200
    assert _me(client, stolen) == 401


def test_token_without_claim_counts_as_version_zero():
    legacy = create_access_token({"sub": EMAIL})
    assert _me(_client(FakeDb()), legacy) == 200
    assert _me(_client(FakeDb(token_version=1)), legacy) == 401


@pytest.mark.parametrize("token", [
    "garbage",
    create_access_token({"sub": EMAIL, "token_version": 2}),
    create_access_token({"sub": EMAIL, "token_version": 3}, expires_delta=timedelta(seconds=-60)),
])
def test_logout_with_dead_token_clears_cookie_but_revokes_nothing(token):
    db = FakeDb(token_version=3)
    res = _client(db).post("/api/auth/logout", headers=_cookie(token))
    assert res.status_code == 200 and "max-age=0" in res.headers["set-cookie"].lower()
    assert db.row["token_version"] == 3


def test_websocket_rejects_revoked_token():
    db = FakeDb(token_version=1)
    assert _ws_auth(db, create_access_token({"sub": EMAIL, "token_version": 1})).email == EMAIL
    for stale in ({"sub": EMAIL, "token_version": 0}, {"sub": EMAIL}):
        with pytest.raises(HTTPException) as exc:
            _ws_auth(db, create_access_token(stale))
        assert exc.value.status_code == 401


@pytest.mark.parametrize("verified", [True, False])
def test_oauth_login_issues_a_token_that_works(verified):
    # Unverified accounts get their credentials (and version) reset during linking.
    db = FakeDb(token_version=4, email_verified=verified)
    token = asyncio.run(auth_module.process_oauth_login(db, EMAIL, "google", "gid"))
    assert db.row["token_version"] == (4 if verified else 5)
    assert _me(_client(db), token) == 200


def test_verify_email_issues_a_token_that_works():
    db = FakeDb(
        token_version=2, email_verified=False, verification_code="123456",
        verification_code_expires=datetime.now(timezone.utc) + timedelta(minutes=5),
    )
    client = _client(db)
    res = client.post("/api/auth/verify-email", json={"email": EMAIL, "code": "123456"})
    token = res.headers["set-cookie"].split("invera_session=")[1].split(";")[0]
    assert _me(client, token) == 200


def test_version_check_adds_no_query():
    db = FakeDb()
    token = create_access_token({"sub": EMAIL, "token_version": 0})
    assert _me(_client(db), token) == 200
    assert db.reads == 2  # id lookup and plan snapshot, as before
