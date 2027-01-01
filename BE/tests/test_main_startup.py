import asyncio
import dataclasses
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import main


class DummyTask:
    def done(self) -> bool:
        return False

    def cancel(self) -> None:
        return None

    def add_done_callback(self, _callback) -> None:
        return None


class FakePool:
    pass


def test_startup_waits_for_migrations_before_ready(monkeypatch):
    created_tasks: list[object] = []
    migration_started = asyncio.Event()
    migration_released = asyncio.Event()

    async def fake_create_pool():
        return FakePool()

    async def fake_run_startup_migrations():
        migration_started.set()
        await migration_released.wait()

    async def fake_cleanup_loop(_pool):
        await asyncio.sleep(0)

    def fake_create_task(coro):
        created_tasks.append(coro)
        coro.close()
        return DummyTask()

    monkeypatch.setattr(main, "settings", dataclasses.replace(main.settings, secret_key="test-secret"))
    monkeypatch.setattr(main, "create_pool", fake_create_pool)
    monkeypatch.setattr(main, "_run_startup_migrations", fake_run_startup_migrations)
    monkeypatch.setattr(main, "payment_order_cleanup_loop", fake_cleanup_loop)
    monkeypatch.setattr(main.asyncio, "create_task", fake_create_task)
    monkeypatch.setattr(main, "close_pool", lambda: asyncio.sleep(0))
    monkeypatch.setattr(main, "_payment_order_cleanup_task", None)
    monkeypatch.setattr(main, "_job_worker", None)

    async def run_startup():
        startup_task = asyncio.get_running_loop().create_task(main.startup_event())
        await migration_started.wait()
        await asyncio.sleep(0)
        assert not startup_task.done()
        assert created_tasks == []
        migration_released.set()
        await asyncio.wait_for(startup_task, timeout=1)

    asyncio.run(run_startup())

    assert len(created_tasks) == 2  # payment order cleanup and the answer queue


def test_shutdown_stops_the_answer_queue_before_closing_what_it_needs(monkeypatch):
    events = []

    async def fake_create_pool():
        return FakePool()

    async def nothing():
        return None

    async def fake_cleanup_loop(_pool):
        await asyncio.sleep(60)

    async def fake_worker(_pool, handler, stop):
        assert handler is main.run_answer_job
        await stop.wait()
        await asyncio.sleep(0.01)
        events.append("worker stopped")

    async def fake_close(name):
        events.append(name)

    monkeypatch.setattr(main, "settings", dataclasses.replace(main.settings, secret_key="test-secret"))
    monkeypatch.setattr(main, "create_pool", fake_create_pool)
    monkeypatch.setattr(main, "_run_startup_migrations", nothing)
    monkeypatch.setattr(main, "payment_order_cleanup_loop", fake_cleanup_loop)
    monkeypatch.setattr(main.job_queue, "run_worker", fake_worker)
    monkeypatch.setattr(main, "close_deepseek_client", lambda: fake_close("client closed"))
    monkeypatch.setattr(main, "close_pool", lambda: fake_close("pool closed"))
    monkeypatch.setattr(main, "_payment_order_cleanup_task", None)
    monkeypatch.setattr(main, "_job_worker", None)

    async def run():
        await main.startup_event()
        await main.shutdown_event()

    asyncio.run(run())

    assert events == ["worker stopped", "client closed", "pool closed"]


def test_startup_requires_secret_key(monkeypatch):
    monkeypatch.setattr(main, "settings", dataclasses.replace(main.settings, secret_key=""))
    with pytest.raises(RuntimeError, match="SECRET_KEY is required"):
        asyncio.run(main.startup_event())


class FakeConn:
    def __init__(self, applied=(), has_schema=False):
        self.applied = set(applied)
        self.has_schema = has_schema
        self.executed: list[str] = []
        self.inserted: list[str] = []

    async def execute(self, sql, *args, **kwargs):
        if sql.lstrip().startswith("INSERT INTO schema_migrations"):
            self.inserted.append(args[0])
        else:
            self.executed.append(sql)

    async def fetch(self, sql, *args):
        return [{"filename": n} for n in self.applied]

    async def fetchval(self, sql, *args):
        return "redeem_codes" if self.has_schema else None

    def transaction(self):
        class Tx:
            async def __aenter__(self_):
                return None

            async def __aexit__(self_, *exc):
                return False

        return Tx()

    async def close(self):
        pass


def _run_migrations(monkeypatch, conn):
    import asyncpg

    async def fake_connect(**kwargs):
        return conn

    monkeypatch.setattr(asyncpg, "connect", fake_connect)
    asyncio.run(main._run_startup_migrations())


def _sql_files():
    return sorted(p.name for p in (main.BASE_DIR / "migrations").glob("*.sql"))


def test_migrations_seed_legacy_db_and_run_only_newer_files(monkeypatch):
    conn = FakeConn(has_schema=True)
    _run_migrations(monkeypatch, conn)
    newer = [f for f in _sql_files() if f > "024_add_redeem_codes.sql"]
    assert len(main.LEGACY_MIGRATIONS) == 24 and not set(newer) & set(main.LEGACY_MIGRATIONS)
    assert sorted(conn.inserted) == _sql_files()
    executed = [s for s in conn.executed if "CREATE TABLE IF NOT EXISTS schema_migrations" not in s]
    assert executed == [(main.BASE_DIR / "migrations" / f).read_text(encoding="utf-8") for f in newer]
    assert any("token_version" in s for s in executed)


def test_migrations_run_only_missing_file(monkeypatch):
    files = _sql_files()
    conn = FakeConn(applied=files[:-1], has_schema=True)
    _run_migrations(monkeypatch, conn)
    assert conn.inserted == [files[-1]]
    assert len([s for s in conn.executed if "schema_migrations" not in s]) == 1


def test_migrations_empty_db_runs_all(monkeypatch):
    conn = FakeConn(has_schema=False)
    _run_migrations(monkeypatch, conn)
    assert sorted(conn.inserted) == _sql_files()
    assert len([s for s in conn.executed if "schema_migrations" not in s]) == len(_sql_files())


def _paths(m):
    return {getattr(r, "path", "") for r in m.app.routes}


def test_api_docs_disabled_by_default_and_meetings_removed():
    p = _paths(main)
    assert not main.settings.api_docs_enabled
    assert not {"/docs", "/redoc", "/openapi.json"} & p
    assert not any(x.endswith("/docs") or x.endswith("/openapi.json") for x in p)
    assert not any("/meetings" in x for x in p)


def test_api_docs_enabled_via_env(monkeypatch):
    import importlib
    import app.core.config as cfg

    monkeypatch.setenv("API_DOCS_ENABLED", "true")
    importlib.reload(cfg)
    m = importlib.reload(main)
    try:
        assert any(x.endswith("/docs") for x in _paths(m)) and "/openapi.json" in _paths(m)
    finally:
        monkeypatch.delenv("API_DOCS_ENABLED")
        importlib.reload(cfg)
        importlib.reload(main)
