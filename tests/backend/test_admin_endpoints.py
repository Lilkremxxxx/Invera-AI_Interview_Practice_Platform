import os
import sys
import uuid
from io import BytesIO
from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.testclient import TestClient
from openpyxl import load_workbook

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "BE"))

from app.api.endpoints.admin import router as admin_router, require_admin, require_primary_admin
from app.api.endpoints.auth import get_current_user
from app.db.session import get_db
from app.schemas.user import UserOut


class FakeDb:
    def __init__(self):
        self.fetch_queries = []
        self.execute_queries = []

    async def fetchval(self, query, *params):
        self.fetch_queries.append((query, params))
        if "COUNT(*)" in query and "questions" in query:
            return 45  # total questions
        if "COUNT(*)" in query and "sessions" in query:
            return 12  # total sessions
        if "SUM(amount_vnd)" in query:
            return 1500000  # total revenue
        return 0

    async def execute(self, query, *params):
        self.execute_queries.append((query, params))
        return "UPDATE 1"

    async def fetchrow(self, query, *params):
        self.fetch_queries.append((query, params))
        if "SELECT id, email, is_admin" in query and "FROM users" in query:
            return {
                "id": uuid.UUID("55555555-5555-5555-5555-555555555555"),
                "email": "candidate@example.com",
                "is_admin": False,
            }
        if "FROM users u" in query and "u.id = $1" in query:
            return {
                "id": uuid.UUID("55555555-5555-5555-5555-555555555555"),
                "email": "candidate@example.com",
                "created_at": datetime(2026, 5, 5, tzinfo=timezone.utc),
                "full_name": "Candidate",
                "is_admin": False,
                "provider": "local",
                "email_verified": True,
                "plan_tier": "pro",
                "plan_status": "active",
                "plan_billing_period": "month",
                "plan_started_at": datetime(2026, 5, 5, tzinfo=timezone.utc),
                "plan_expires_at": datetime(2026, 6, 5, tzinfo=timezone.utc),
                "additional_sessions": 2,
                "additional_sessions_purchased": 6,
                "session_count": 3,
                "avg_score": 8.4,
            }
        if "SELECT additional_sessions" in query:
            return {"additional_sessions": 2}
        if "COALESCE(SUM(amount_vnd), 0)::int AS total_revenue" in query:
            return {
                "total_revenue": 1500000,
                "basic_revenue": 0,
                "pro_revenue": 0,
                "premium_revenue": 0,
                "additional_sessions_count": 0,
            }
        return None

    async def fetch(self, query, *params):
        self.fetch_queries.append((query, params))
        if "FROM users u" in query:
            return [
                {
                    "id": uuid.UUID("55555555-5555-5555-5555-555555555555"),
                    "email": "candidate@example.com",
                    "created_at": datetime(2026, 5, 5, tzinfo=timezone.utc),
                    "full_name": "Candidate",
                    "is_admin": False,
                    "provider": "local",
                    "email_verified": True,
                    "plan_tier": "pro",
                    "plan_status": "active",
                    "plan_billing_period": "month",
                    "plan_started_at": datetime(2026, 5, 5, tzinfo=timezone.utc),
                    "plan_expires_at": datetime(2026, 6, 5, tzinfo=timezone.utc),
                    "additional_sessions": 2,
                    "additional_sessions_purchased": 6,
                    "session_count": 3,
                    "avg_score": 8.4,
                }
            ]
        if "questions" in query:
            return [
                {
                    "id": i,
                    "major": "technology",
                    "role": "frontend",
                    "level": "junior",
                    "text": f"Question {i}",
                    "text_en": f"Question {i}",
                    "text_vi": f"Question {i}",
                    "category": "React",
                    "category_en": "React",
                    "category_vi": "React",
                    "difficulty": "medium",
                    "ideal_answer": "Ideal answer content",
                    "ideal_answer_en": "Ideal answer content",
                    "ideal_answer_vi": "Ideal answer content",
                    "tags": ["react", "frontend"],
                }
                for i in range(1, 6)
            ]
        if "payment_orders" in query:
            if "day" in query:
                return [
                    {
                        "day": "2026-05-30",
                        "total_revenue": 500000,
                        "basic_revenue": 0,
                        "pro_revenue": 0,
                        "premium_revenue": 0,
                        "additional_sessions_count": 0,
                    }
                ]
            if "month" in query:
                return [{"month": "2026-05", "total_revenue": 1000000}]
        if "sessions" in query:
            return [
                {
                    "id": uuid.UUID("33333333-3333-3333-3333-333333333333"),
                    "user_id": uuid.UUID("44444444-4444-4444-4444-444444444444"),
                    "user_email": "user@example.com",
                    "user_full_name": "John Doe",
                    "major": "technology",
                    "role": "frontend",
                    "level": "junior",
                    "mode": "voice",
                    "status": "COMPLETED",
                    "created_at": datetime(2026, 5, 20, tzinfo=timezone.utc),
                    "completed_at": datetime(2026, 5, 20, tzinfo=timezone.utc),
                    "time_limit_minutes": 30,
                    "question_count": 5,
                    "avg_score": 8.5,
                }
            ]
        return []


def _build_admin_user() -> UserOut:
    return UserOut(
        id=uuid.UUID("11111111-1111-1111-1111-111111111111"),
        email="admin@example.com",
        created_at="2026-05-05T00:00:00Z",
        full_name="Admin User",
        is_admin=True,
        is_primary_admin=True,
    )


def test_admin_list_questions_pagination():
    app = FastAPI()
    app.include_router(admin_router, prefix="/api/admin")

    fake_db = FakeDb()

    async def override_db():
        yield fake_db

    async def override_require_admin():
        return _build_admin_user()

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[require_admin] = override_require_admin

    client = TestClient(app)
    response = client.get("/api/admin/questions?page=2&size=5&search=react")
    assert response.status_code == 200
    data = response.json()
    assert data["page"] == 2
    assert data["size"] == 5
    assert data["total"] == 45
    assert len(data["items"]) == 5
    assert data["items"][0]["text"] == "Question 1"


def test_admin_revenue_endpoint(monkeypatch):
    app = FastAPI()
    app.include_router(admin_router, prefix="/api/admin")

    fake_db = FakeDb()

    async def override_db():
        yield fake_db

    async def override_require_admin():
        return _build_admin_user()

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[require_admin] = override_require_admin

    # Mock the settings so PayOS sync is skipped or doesn't throw
    import app.api.endpoints.admin as admin_module
    from types import SimpleNamespace
    monkeypatch.setattr(admin_module, "settings", SimpleNamespace(
        payos_client_id=None,
        payos_api_key=None,
        payos_checksum_key=None
    ))

    client = TestClient(app)
    response = client.get("/api/admin/revenue")
    assert response.status_code == 200
    data = response.json()
    assert data["total_revenue"] == 1500000
    assert len(data["daily"]) == 1
    assert data["daily"][0]["revenue"] == 500000
    assert data["breakdown"]["summary"]["total_revenue"] == 1500000
    assert len(data["breakdown"]["daily"]) == 30


def test_admin_list_sessions_endpoint():
    app = FastAPI()
    app.include_router(admin_router, prefix="/api/admin")

    fake_db = FakeDb()

    async def override_db():
        yield fake_db

    async def override_require_admin():
        return _build_admin_user()

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[require_admin] = override_require_admin

    client = TestClient(app)
    response = client.get("/api/admin/sessions?limit=10&offset=0&search=john")
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 12
    assert len(data["items"]) == 1
    assert data["items"][0]["user_full_name"] == "John Doe"


def test_admin_list_users_includes_additional_session_totals():
    app = FastAPI()
    app.include_router(admin_router, prefix="/api/admin")

    fake_db = FakeDb()

    async def override_db():
        yield fake_db

    async def override_require_admin():
        return _build_admin_user()

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[require_admin] = override_require_admin

    client = TestClient(app)
    response = client.get("/api/admin/users?limit=1&offset=0")
    assert response.status_code == 200
    data = response.json()
    assert data[0]["additional_sessions_purchased"] == 6
    assert data[0]["additional_sessions"] == 2


def test_admin_adjust_additional_sessions_updates_user_balance():
    app = FastAPI()
    app.include_router(admin_router, prefix="/api/admin")

    fake_db = FakeDb()

    async def override_db():
        yield fake_db

    async def override_require_primary_admin():
        return _build_admin_user()

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[require_primary_admin] = override_require_primary_admin

    client = TestClient(app)
    response = client.post(
        "/api/admin/users/55555555-5555-5555-5555-555555555555/additional-sessions",
        json={"delta": 4, "reason": "manual top-up"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["additional_sessions"] == 2
    assert body["additional_sessions_purchased"] == 6
    assert fake_db.execute_queries


def test_admin_export_active_users_returns_xlsx():
    app = FastAPI()
    app.include_router(admin_router, prefix="/api/admin")

    fake_db = FakeDb()

    async def override_db():
        yield fake_db

    async def override_require_admin():
        return _build_admin_user()

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[require_admin] = override_require_admin

    client = TestClient(app)
    response = client.get("/api/admin/users/export/active")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")

    workbook = load_workbook(BytesIO(response.content))
    sheet = workbook.active
    assert sheet["A1"].value == "STT"
    assert sheet["C2"].value == "candidate@example.com"
    assert sheet["F2"].value == 6
    assert sheet["H2"].value == 3


class FakeStatsDb:
    async def fetchrow(self, query, *params):
        return {
            "total_users": 10,
            "total_admins": 1,
            "total_sessions": 12,
            "completed_sessions": 8,
            "active_users": 3,
            "total_answers": 40,
            "avg_score": 7.1,
            "total_questions": 45,
            "total_revenue": 1500000,
        }

    async def fetch(self, query, *params):
        return []


def test_admin_stats_reports_active_users_from_database():
    app = FastAPI()
    app.include_router(admin_router, prefix="/api/admin")

    async def override_db():
        yield FakeStatsDb()

    async def override_require_admin():
        return _build_admin_user()

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[require_admin] = override_require_admin

    client = TestClient(app)
    response = client.get("/api/admin/stats")

    assert response.status_code == 200
    assert response.json()["active_users"] == 3
