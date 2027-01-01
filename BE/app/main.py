import asyncio
import logging
import mimetypes
from pathlib import Path
from urllib.parse import urlsplit
from fastapi import FastAPI, HTTPException, Request
from fastapi.openapi.utils import get_openapi
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from app.api.endpoints.admin import router as admin_router
from app.api.endpoints.auth import router as login_router
from app.api.endpoints.billing import router as billing_router
from app.api.endpoints.profile import router as profile_router
from app.api.endpoints.qna import router as qna_router
from app.api.endpoints.question_audio import router as question_audio_router
from app.api.endpoints.sessions import router as sessions_router, run_answer_job
from app.api.endpoints.test_automation import router as test_automation_router
from app.core.config import settings
from app.core.security import SESSION_COOKIE
from app.db.session import create_pool, close_pool
from app.services import job_queue
from app.services.deepseek_client import close_deepseek_client
from app.services.payment_orders import payment_order_cleanup_loop

# Filter out Chrome DevTools Protocol requests from logs
class EndpointFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        return record.getMessage().find("/json/") == -1

# Apply filter to uvicorn access logger
logging.getLogger("uvicorn.access").addFilter(EndpointFilter())

BASE_DIR = settings.backend_dir

app = FastAPI(
    title="Invera API",
    docs_url=f"{settings.api_prefix}/docs" if settings.api_docs_enabled else None,
    redoc_url=f"{settings.api_prefix}/redoc" if settings.api_docs_enabled else None,
    openapi_url=f"{settings.api_prefix}/openapi.json" if settings.api_docs_enabled else None,
)

CANONICAL_HOST = "invera.pp.ua"
PUBLIC_HOSTS = {CANONICAL_HOST, "www.invera.pp.ua"}


def _forwarded_proto(request: Request) -> str:
    header = request.headers.get("x-forwarded-proto")
    if header:
        return header.split(",")[0].strip().lower()

    cf_visitor = request.headers.get("cf-visitor", "")
    if '"scheme":"https"' in cf_visitor.lower():
        return "https"
    if '"scheme":"http"' in cf_visitor.lower():
        return "http"

    return request.url.scheme.lower()


def _host_without_port(request: Request) -> str:
    forwarded_host = request.headers.get("x-forwarded-host")
    raw_host = forwarded_host or request.headers.get("host") or request.url.netloc
    return raw_host.split(",")[0].strip().split(":")[0].lower()


def _canonical_redirect_url(request: Request) -> str | None:
    host = _host_without_port(request)
    if host not in PUBLIC_HOSTS:
        return None

    forwarded_proto = _forwarded_proto(request)
    if forwarded_proto == "https" and host == CANONICAL_HOST:
        return None

    target = request.url.replace(scheme="https", netloc=CANONICAL_HOST)
    return str(target)


@app.middleware("http")
async def enforce_public_https(request: Request, call_next):
    redirect_url = _canonical_redirect_url(request)
    if redirect_url:
        return RedirectResponse(url=redirect_url, status_code=308)

    return await call_next(request)


# HMAC-verified server-to-server callback; never carries a session cookie.
CSRF_EXEMPT_PATHS = {f"{settings.api_prefix}/billing/payos/webhook"}


# Registered before add_security_headers and CORSMiddleware (later = outer), so a 403 still carries both.
@app.middleware("http")
async def reject_cross_origin_cookie_writes(request: Request, call_next):
    unsafe = request.method in {"POST", "PUT", "PATCH", "DELETE"}
    # Origin check also covers cookie-less logins (login CSRF); server-to-server webhooks send no Origin.
    if unsafe and request.url.path not in CSRF_EXEMPT_PATHS and (SESSION_COOKIE in request.cookies or "origin" in request.headers):
        origin = request.headers.get("origin")
        if not origin and request.headers.get("referer"):
            parts = urlsplit(request.headers["referer"])
            origin = f"{parts.scheme}://{parts.netloc}"
        if origin not in settings.cors_allowed_origins:
            return JSONResponse({"detail": "Origin không hợp lệ."}, status_code=403)
    return await call_next(request)


# Cloudflare adds its Web Analytics beacon to every HTML page at the edge; it is not in our build.
CLOUDFLARE_BEACON = "https://static.cloudflareinsights.com"
CLOUDFLARE_BEACON_REPORTS = "https://cloudflareinsights.com"

BASE_CSP = "frame-ancestors 'none'; object-src 'none'; base-uri 'self'"
CONTENT_SECURITY_POLICY = "; ".join([
    BASE_CSP,
    "default-src 'self'",
    f"script-src 'self' 'wasm-unsafe-eval' {CLOUDFLARE_BEACON}",
    # Radix, Sonner and the chart component inject <style> tags at runtime.
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    # Older Safari does not match wss: with 'self', so the live interview host is spelled out.
    f"connect-src 'self' wss://{CANONICAL_HOST} {CLOUDFLARE_BEACON_REPORTS}",
    "form-action 'self'",
])

# shortcut: builds without the marker in FE/index.html load models and fonts from CDNs, so their page keeps the old
# policy and either side can be deployed first. Delete this and its use below once no such build can come back.
SELF_HOSTED_MARKER = 'name="invera-assets"'
MEDIAPIPE_WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.8/wasm/"
CDN_BUILD_CSP = (
    CONTENT_SECURITY_POLICY
    .replace("script-src", f"script-src {MEDIAPIPE_WASM}")
    .replace("style-src", "style-src https://fonts.googleapis.com")
    .replace("font-src", "font-src https://fonts.gstatic.com")
    .replace("connect-src", f"connect-src {MEDIAPIPE_WASM} https://storage.googleapis.com/mediapipe-models/")
)

SECURITY_HEADERS = {
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Strict-Transport-Security": "max-age=31536000",
    "Content-Security-Policy": CONTENT_SECURITY_POLICY,
    "Permissions-Policy": "camera=(self), microphone=(self), geolocation=()",
}


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    # Swagger and ReDoc need inline scripts; both URLs are None unless API_DOCS_ENABLED=true.
    if request.url.path in (request.app.docs_url, request.app.redoc_url):
        response.headers["Content-Security-Policy"] = BASE_CSP
    for name, value in SECURITY_HEADERS.items():
        response.headers.setdefault(name, value)
    return response

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(login_router, prefix=f"{settings.api_prefix}/auth", tags=["auth"])
app.include_router(profile_router, prefix=f"{settings.api_prefix}/profile", tags=["profile"])
app.include_router(qna_router, prefix=f"{settings.api_prefix}/qna", tags=["qna"])
app.include_router(sessions_router, prefix=f"{settings.api_prefix}/sessions", tags=["sessions"])
app.include_router(question_audio_router, prefix=f"{settings.api_prefix}/sessions", tags=["sessions"])
app.include_router(billing_router, prefix=f"{settings.api_prefix}/billing", tags=["billing"])
app.include_router(admin_router, prefix=f"{settings.api_prefix}/admin", tags=["admin"])
if settings.test_automation_enabled:
    app.include_router(test_automation_router, prefix=f"{settings.api_prefix}/test-automation", tags=["test-automation"])

settings.uploads_dir.mkdir(exist_ok=True)
settings.private_uploads_dir.mkdir(exist_ok=True)
settings.interview_tts_dir.mkdir(parents=True, exist_ok=True)
app.mount("/media", StaticFiles(directory=str(settings.uploads_dir)), name="media")

_payment_order_cleanup_task: asyncio.Task[None] | None = None
_job_worker: tuple[asyncio.Task[None], asyncio.Event] | None = None


# Unknown to Python 3.11, which would send both as text/plain.
mimetypes.add_type("font/woff2", ".woff2")
mimetypes.add_type("application/octet-stream", ".task")


def _frontend_index() -> Path:
    return settings.frontend_dist_dir / "index.html"


def _build_openapi():
    return get_openapi(
        title=app.title,
        version="1.0.0",
        description="Invera public API served under /api.",
        routes=app.routes,
    )


@app.get("/healthz", include_in_schema=False)
async def healthcheck():
    return {"status": "ok"}


if settings.api_docs_enabled:
    @app.get("/openapi.json", include_in_schema=False)
    async def openapi_alias():
        return JSONResponse(_build_openapi())


LEGACY_MIGRATIONS = [
    "001_create_sessions_questions_answers.sql",
    "002_add_admin_and_reset_token.sql",
    "003_add_email_verification.sql",
    "004_add_verification_resend_cooldown.sql",
    "005_add_admin_invites.sql",
    "006_add_plan_billing.sql",
    "007_add_profile_uploads.sql",
    "008_add_question_bank_majors.sql",
    "009_add_qna_threads.sql",
    "010_add_redeem_code_redemptions.sql",
    "011_add_session_question_sets.sql",
    "012_add_question_localizations.sql",
    "013_convert_answer_scores_to_ten_scale.sql",
    "014_add_session_time_limit.sql",
    "015_update_session_time_limit_constraint.sql",
    "016_add_additional_sessions.sql",
    "017_add_user_resume_and_cv_questions.sql",
    "018_add_session_evaluation_and_plan.sql",
    "019_add_answer_telemetry.sql",
    "020_add_sessions_created_at_index.sql",
    "021_add_interview_follow_ups.sql",
    "022_add_resume_questions_to_users.sql",
    "023_add_session_language.sql",
    "024_add_redeem_codes.sql",
]


async def _run_startup_migrations() -> None:
    import asyncpg

    conn = await asyncpg.connect(
        host=settings.pg_host,
        port=settings.pg_port,
        database=settings.pg_dbname,
        user=settings.pg_user,
        password=settings.pg_password,
        timeout=30.0,
    )
    try:
        await conn.execute(
            "CREATE TABLE IF NOT EXISTS schema_migrations ("
            "filename TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())"
        )
        applied = {row["filename"] for row in await conn.fetch("SELECT filename FROM schema_migrations")}
        insert_sql = "INSERT INTO schema_migrations (filename) VALUES ($1) ON CONFLICT DO NOTHING"
        if not applied and await conn.fetchval("SELECT to_regclass('public.redeem_codes')") is not None:
            # DB predates tracking: mark the legacy files as applied without re-running them.
            for migration in LEGACY_MIGRATIONS:
                await conn.execute(insert_sql, migration)
            applied = set(LEGACY_MIGRATIONS)
        for migration in sorted(p.name for p in (BASE_DIR / "migrations").glob("*.sql")):
            if migration in applied:
                continue
            sql = (BASE_DIR / "migrations" / migration).read_text(encoding="utf-8")
            async with conn.transaction():
                await conn.execute(sql, timeout=300.0)
                await conn.execute(insert_sql, migration)
            print(f"✅ Migration applied: {migration}")
    finally:
        await conn.close()


@app.on_event("startup")
async def startup_event():
    if not settings.secret_key:
        raise RuntimeError("SECRET_KEY is required")
    print("🚀 Starting server...")
    pool = await create_pool()
    try:
        await _run_startup_migrations()
    except Exception as e:
        print(f"❌ Database pool initialization error: {e}")
        await close_pool()
        raise
    global _payment_order_cleanup_task
    if _payment_order_cleanup_task is None or _payment_order_cleanup_task.done():
        _payment_order_cleanup_task = asyncio.create_task(payment_order_cleanup_loop(pool))
    global _job_worker
    if _job_worker is None:
        _job_worker = job_queue.start_worker(pool, run_answer_job)
    print("✅ Server ready!")


@app.on_event("shutdown")
async def shutdown_event():
    print("🛑 Shutting down server...")
    global _payment_order_cleanup_task
    if _payment_order_cleanup_task is not None:
        _payment_order_cleanup_task.cancel()
        try:
            await _payment_order_cleanup_task
        except asyncio.CancelledError:
            pass
        _payment_order_cleanup_task = None
    # Before the DeepSeek client and the pool close: running jobs still need both.
    global _job_worker
    if _job_worker is not None:
        await job_queue.stop_worker(*_job_worker)
        _job_worker = None
    await close_deepseek_client()
    await close_pool()
    print("✅ Server stopped!")


@app.api_route("/{full_path:path}", methods=["GET", "HEAD"], include_in_schema=False)
async def serve_frontend(full_path: str):
    api_root = settings.api_prefix.strip("/")
    if full_path == api_root or full_path.startswith(f"{api_root}/") or full_path == "media" or full_path.startswith("media/"):
        raise HTTPException(status_code=404, detail="Not found")

    index_file = _frontend_index()
    if not index_file.exists():
        raise HTTPException(status_code=503, detail="Frontend build not published yet")

    dist_root = settings.frontend_dist_dir.resolve()
    requested_path = (dist_root / full_path).resolve()

    try:
        requested_path.relative_to(dist_root)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="Not found") from exc

    if full_path and requested_path.is_file():
        # Vite puts a content hash in these names; FileResponse cannot answer 304, so without this 18 MB reload.
        hashed = full_path.startswith("assets/")
        return FileResponse(
            requested_path,
            headers={"Cache-Control": "public, max-age=31536000, immutable"} if hashed else None,
        )

    if full_path and "." in Path(full_path).name:
        raise HTTPException(status_code=404, detail="Asset not found")

    self_hosted = SELF_HOSTED_MARKER in index_file.read_text(encoding="utf-8")
    return FileResponse(index_file, headers=None if self_hosted else {"Content-Security-Policy": CDN_BUILD_CSP})
