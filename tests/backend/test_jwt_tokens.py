import os
import sys
from datetime import timedelta

import jwt
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "BE"))

import app.core.security as security


def test_tokens_are_pyjwt_hs256_and_expire(monkeypatch):
    monkeypatch.setattr(security, "SECRET_KEY", "k" * 48)
    token = security.create_access_token({"sub": "u@example.com"})
    assert jwt.get_unverified_header(token)["alg"] == "HS256"
    assert jwt.decode(token, "k" * 48, algorithms=["HS256"])["sub"] == "u@example.com"

    expired = security.create_access_token({"sub": "u@example.com"}, expires_delta=timedelta(seconds=-1))
    with pytest.raises(jwt.ExpiredSignatureError):
        jwt.decode(expired, "k" * 48, algorithms=["HS256"])


def test_python_jose_is_gone():
    for mod in ("app.core.security", "app.api.endpoints.auth", "app.api.endpoints.sessions"):
        __import__(mod)
    assert not any(name == "jose" or name.startswith("jose.") for name in sys.modules)
