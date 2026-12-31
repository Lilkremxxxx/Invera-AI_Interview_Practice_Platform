import hashlib
import hmac
import logging
import time
from urllib.parse import quote, urlencode

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.security import OAuth2PasswordRequestForm, OAuth2PasswordBearer
from typing import Optional
import asyncpg
import secrets
import httpx
from datetime import datetime, timedelta, timezone
import jwt
from jwt import InvalidTokenError as JWTError

from app.db.session import get_db
from app.core.config import settings
from app.schemas.user import (
    EmailVerificationResponse,
    ForgotPasswordRequest,
    RegisterResponse,
    ResendVerificationCodeRequest,
    ResetPasswordRequest,
    UserCreate,
    UserOut,
    VerificationDeliveryResponse,
    VerifyEmailRequest,
)
from app.core.security import hash_password, verify_password, create_access_token, SECRET_KEY, ALGORITHM, SESSION_COOKIE
from app.services.email import send_password_reset_email, send_verification_email
from app.services.plans import get_user_plan_snapshot

router = APIRouter()
logger = logging.getLogger(__name__)

oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.api_prefix}/auth/login", auto_error=False)

# shortcut: chỉ đúng với 1 worker uvicorn; nếu tăng workers thì chuyển sang DB/Redis
_failures: dict[str, list[float]] = {}
_DUMMY_HASH = hash_password("dummy-password-for-timing")


def _failure_count(key: str, window: float) -> int:
    now = time.monotonic()
    recent = [t for t in _failures.get(key, []) if now - t < window]
    if recent:
        _failures[key] = recent
    else:
        _failures.pop(key, None)
    return len(recent)


def _record_failure(key: str) -> None:
    if len(_failures) > 10000:
        now = time.monotonic()
        for k in [k for k, ts in _failures.items() if now - ts[-1] > 3600]:
            del _failures[k]
    _failures.setdefault(key, []).append(time.monotonic())


async def _neutralize_credentials(db: asyncpg.Connection, user_id) -> None:
    """Chiếm trước email chưa xác thực rồi để OAuth liên kết: bỏ mật khẩu/reset token của kẻ đó."""
    await db.execute(
        """
        UPDATE users
        SET password_hash = $1, reset_token = NULL, reset_token_expires = NULL,
            token_version = token_version + 1
        WHERE id = $2
        """,
        hash_password(secrets.token_urlsafe(32)),
        user_id,
    )


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _is_primary_admin_email(email: str) -> bool:
    return _normalize_email(email) in settings.primary_admin_emails


def _generate_verification_code() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


async def _issue_verification_code(
    db: asyncpg.Connection,
    *,
    user_id,
) -> tuple[str, datetime]:
    code = _generate_verification_code()
    expires_at = _utcnow() + timedelta(minutes=settings.verification_code_ttl_minutes)
    await db.execute(
        """
        UPDATE users
        SET verification_code = $1,
            verification_code_expires = $2,
            updated_at = NOW()
        WHERE id = $3
        """,
        code,
        expires_at,
        user_id,
    )
    return code, expires_at


async def _mark_verification_code_sent(
    db: asyncpg.Connection,
    *,
    user_id,
) -> datetime:
    sent_at = _utcnow()
    await db.execute(
        """
        UPDATE users
        SET verification_code_sent_at = $1, updated_at = NOW()
        WHERE id = $2
        """,
        sent_at,
        user_id,
    )
    return sent_at


def _resend_cooldown_remaining(sent_at: datetime | None) -> int:
    if not sent_at:
        return 0

    elapsed = (_utcnow() - sent_at).total_seconds()
    remaining = settings.verification_resend_cooldown_seconds - int(elapsed)
    return max(0, remaining)


def _verification_delivery_message() -> str:
    if settings.email_delivery_mode.lower() == "smtp":
        return "Tài khoản đã được tạo. Vui lòng nhập mã xác thực đã gửi đến email của bạn."
    return (
        "Tài khoản đã được tạo. Máy chủ hiện chưa bật gửi email thật; "
        "mã xác thực đang được ghi vào backend logs để kiểm thử."
    )


def _frontend_redirect(path: str, **params: str) -> str:
    base = settings.frontend_public_url.rstrip("/")
    query = urlencode({key: value for key, value in params.items() if value})
    if query:
        return f"{base}{path}?{query}"
    return f"{base}{path}"


def _frontend_reset_password_link(token: str) -> str:
    base = settings.frontend_reset_password_url
    query = urlencode({"token": token})
    return f"{base}?{query}"


def _hash_reset_token(token: str) -> str:
    # Plain SHA-256 is enough: the token is 256 random bits, not a guessable password.
    return hashlib.sha256(token.encode()).hexdigest()


def _normalize_oauth_mode(mode: str | None) -> str:
    return "signup" if (mode or "").strip().lower() == "signup" else "login"


def _oauth_verification_redirect(
    *,
    email: str,
    message: str,
    resend_available_in_seconds: int,
) -> RedirectResponse:
    return RedirectResponse(
        _frontend_redirect(
            "/verify-email",
            email=email,
            message=message,
            resend_available_in_seconds=str(resend_available_in_seconds),
        ),
        status_code=302,
    )


def _oauth_error_redirect(
    provider: str,
    detail: str,
    *,
    email: str | None = None,
    admin_restricted: bool = False,
    signup_required: bool = False,
) -> RedirectResponse:
    if admin_restricted:
        return RedirectResponse(
            _frontend_redirect(
                "/admin/login",
                notice="admin-local-only",
                oauth_provider=provider,
                email=email or "",
                oauth_error=detail,
            ),
            status_code=302,
        )

    if signup_required:
        return RedirectResponse(
            _frontend_redirect(
                "/signup",
                notice="oauth-signup-required",
                oauth_provider=provider,
                email=email or "",
            ),
            status_code=302,
        )

    return RedirectResponse(
        _frontend_redirect(
            "/login",
            oauth_provider=provider,
            oauth_error=detail,
        ),
        status_code=302,
    )


async def _pending_admin_invite_exists(db: asyncpg.Connection, email: str) -> bool:
    invite = await db.fetchrow(
        "SELECT id FROM admin_invites WHERE email = $1 AND status = 'pending'",
        _normalize_email(email),
    )
    return invite is not None


async def _ensure_primary_admin_privilege(db: asyncpg.Connection, email: str) -> None:
    if not _is_primary_admin_email(email):
        return

    await db.execute(
        """
        UPDATE users
        SET is_admin = TRUE,
            updated_at = NOW()
        WHERE email = $1
          AND email_verified = TRUE
          AND is_admin = FALSE
        """,
        _normalize_email(email),
    )



async def _activate_admin_invite_if_needed(db: asyncpg.Connection, email: str) -> bool:
    normalized_email = _normalize_email(email)
    invite = await db.fetchrow(
        """
        SELECT id
        FROM admin_invites
        WHERE email = $1 AND status = 'pending'
        """,
        normalized_email,
    )
    if not invite:
        return False

    await db.execute(
        """
        UPDATE users
        SET is_admin = TRUE,
            updated_at = NOW()
        WHERE email = $1
        """,
        normalized_email,
    )
    await db.execute(
        """
        UPDATE admin_invites
        SET status = 'activated',
            activated_at = NOW()
        WHERE id = $1
        """,
        invite["id"],
    )
    return True


async def _load_user_out_by_email(
    db: asyncpg.Connection, email: str, *, token_version: int | None = None
) -> UserOut:
    """Callers authenticating a JWT must pass its token_version, or revoked tokens are accepted."""
    normalized_email = _normalize_email(email)
    await _ensure_primary_admin_privilege(db, normalized_email)
    user = await db.fetchrow(
        """
        SELECT id, token_version
        FROM users
        WHERE email = $1
        """,
        normalized_email,
    )
    if user is None or (token_version is not None and token_version != user["token_version"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Không thể xác thực quyền truy cập!",
            headers={"WWW-Authenticate": "Bearer"},
        )

    snapshot = await get_user_plan_snapshot(db, user["id"])
    return UserOut(
        id=snapshot["id"],
        email=snapshot["email"],
        created_at=snapshot["created_at"],
        full_name=snapshot["full_name"],
        is_admin=snapshot["is_admin"],
        is_primary_admin=_is_primary_admin_email(snapshot["email"]),
        email_verified=snapshot["email_verified"],
        plan_tier=snapshot["plan_tier"],
        plan_status=snapshot["plan_status"],
        plan_billing_period=snapshot["plan_billing_period"],
        plan_started_at=snapshot["plan_started_at"],
        plan_expires_at=snapshot["plan_expires_at"],
        session_limit=snapshot["session_limit"],
        sessions_used=snapshot["sessions_used"],
        can_start_new_session=snapshot["can_start_new_session"],
        can_use_qna=snapshot["can_use_qna"],
        is_billing_exempt=snapshot["is_billing_exempt"],
        avatar_url=snapshot["avatar_url"],
        resume_uploaded=snapshot["resume_uploaded"],
        resume_filename=snapshot["resume_filename"],
    )


async def _register_local_user(
    *,
    db: asyncpg.Connection,
    user_in: UserCreate,
    require_pending_admin_invite: bool = False,
) -> RegisterResponse:
    normalized_email = _normalize_email(user_in.email)
    existing_user = await db.fetchrow(
        "SELECT id, email FROM users WHERE email = $1",
        normalized_email,
    )
    if existing_user:
        raise HTTPException(status_code=400, detail="Email này đã tồn tại!")

    if require_pending_admin_invite and not (
        _is_primary_admin_email(normalized_email)
        or await _pending_admin_invite_exists(db, normalized_email)
    ):
        raise HTTPException(
            status_code=403,
            detail="Email này chưa được cấp quyền đăng ký admin.",
        )

    hashed_pwd = hash_password(user_in.password)
    new_user = await db.fetchrow(
        """
        INSERT INTO users (email, password_hash, full_name, email_verified, plan_tier, plan_status)
        VALUES ($1, $2, $3, FALSE, 'free_trial', 'active')
        RETURNING id, email
        """,
        normalized_email,
        hashed_pwd,
        user_in.full_name,
    )
    code, _ = await _issue_verification_code(db, user_id=new_user["id"])
    resend_available_in_seconds = 0
    message = _verification_delivery_message()

    try:
        await send_verification_email(new_user["email"], code)
        await _mark_verification_code_sent(db, user_id=new_user["id"])
        resend_available_in_seconds = settings.verification_resend_cooldown_seconds
    except Exception:
        logger.exception("Failed to deliver verification email for %s during register", new_user["email"])
        message = (
            "Tài khoản đã được tạo nhưng chưa thể gửi email xác thực. "
            "Vui lòng dùng chức năng gửi lại mã sau khi cấu hình email hoàn tất."
        )

    current_user = await _load_user_out_by_email(db, new_user["email"])
    return RegisterResponse(
        id=current_user.id,
        email=current_user.email,
        created_at=current_user.created_at,
        full_name=current_user.full_name,
        is_admin=current_user.is_admin,
        is_primary_admin=current_user.is_primary_admin,
        email_verified=current_user.email_verified,
        plan_tier=current_user.plan_tier,
        plan_status=current_user.plan_status,
        plan_billing_period=current_user.plan_billing_period,
        plan_started_at=current_user.plan_started_at,
        plan_expires_at=current_user.plan_expires_at,
        session_limit=current_user.session_limit,
        sessions_used=current_user.sessions_used,
        can_start_new_session=current_user.can_start_new_session,
        can_use_qna=current_user.can_use_qna,
        is_billing_exempt=current_user.is_billing_exempt,
        avatar_url=current_user.avatar_url,
        resume_uploaded=current_user.resume_uploaded,
        resume_filename=current_user.resume_filename,
        verification_required=True,
        message=message,
        resend_available_in_seconds=resend_available_in_seconds,
    )


# 1. Register
@router.post("/register", response_model=RegisterResponse)
async def register(user_in: UserCreate, db: asyncpg.Connection = Depends(get_db)):
    return await _register_local_user(db=db, user_in=user_in)


@router.post("/admin/register", response_model=RegisterResponse)
async def admin_register(user_in: UserCreate, db: asyncpg.Connection = Depends(get_db)):
    return await _register_local_user(
        db=db,
        user_in=user_in,
        require_pending_admin_invite=True,
    )


def _set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        SESSION_COOKIE, token,
        max_age=settings.access_token_expire_minutes * 60,
        httponly=True, secure=True, samesite="lax", path="/",
    )


# 2. Login
@router.post("/login")
async def login(
    response: Response,
    db: asyncpg.Connection = Depends(get_db),
    form_data: OAuth2PasswordRequestForm = Depends(),
):
    normalized_email = _normalize_email(form_data.username)
    fail_key = f"login:{normalized_email}"
    await _ensure_primary_admin_privilege(db, normalized_email)
    user = await db.fetchrow(
        "SELECT id, email, password_hash, provider, email_verified, token_version FROM users WHERE email = $1",
        normalized_email,
    )
    # Check, compare and record run with no await in between, so parallel requests can't all slip through.
    if _failure_count(fail_key, 900) >= 10:
        raise HTTPException(status_code=429, detail="Thử lại sau ít phút.")
    # Luôn chạy verify_password (hash giả nếu không có user) để không dò được email qua thời gian/thông báo.
    password_ok = verify_password(form_data.password, user["password_hash"] if user else _DUMMY_HASH)
    if not user or not password_ok:
        _record_failure(fail_key)
        raise HTTPException(status_code=401, detail="Email hoặc mật khẩu không đúng!")
    _failures.pop(fail_key, None)
    if user["provider"] == "local" and not user["email_verified"]:
        raise HTTPException(
            status_code=403,
            detail="Email chưa được xác thực. Vui lòng nhập mã xác thực đã gửi đến Gmail của bạn.",
        )

    access_token_expires = timedelta(minutes=settings.access_token_expire_minutes)
    access_token = create_access_token(
        data={"sub": user["email"], "token_version": user["token_version"]}, expires_delta=access_token_expires
    )
    _set_session_cookie(response, access_token)
    return {"ok": True}


async def get_current_user(
    request: Request,
    db: asyncpg.Connection = Depends(get_db),
    bearer: Optional[str] = Depends(oauth2_scheme),
):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Không thể xác thực quyền truy cập!",
        headers={"WWW-Authenticate": "Bearer"},
    )
    token = request.cookies.get(SESSION_COOKIE) or bearer
    if not token:
        raise credentials_exception
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    # Tokens issued before versioning have no claim and count as version 0.
    return await _load_user_out_by_email(db, email, token_version=payload.get("token_version", 0))


# 3. /me
@router.get("/me", response_model=UserOut)
async def read_users_me(current_user: UserOut = Depends(get_current_user)):
    return current_user


@router.post("/logout")
async def logout(
    request: Request,
    response: Response,
    db: asyncpg.Connection = Depends(get_db),
    bearer: Optional[str] = Depends(oauth2_scheme),
):
    try:
        payload = jwt.decode(request.cookies.get(SESSION_COOKIE) or bearer, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        payload = None
    if payload:
        # Signs out every device; matching the version stops an already revoked token from doing it again.
        await db.execute(
            "UPDATE users SET token_version = token_version + 1 WHERE email = $1 AND token_version = $2",
            payload.get("sub"),
            payload.get("token_version", 0),
        )
    response.delete_cookie(SESSION_COOKIE, path="/", secure=True, httponly=True, samesite="lax")
    return {"ok": True}


@router.post("/verify-email", response_model=EmailVerificationResponse)
async def verify_email(req: VerifyEmailRequest, response: Response, db: asyncpg.Connection = Depends(get_db)):
    normalized_email = _normalize_email(req.email)
    normalized_code = req.code.strip()

    user = await db.fetchrow(
        """
        SELECT id, email, created_at, is_admin, email_verified, verification_code, verification_code_expires,
               token_version
        FROM users
        WHERE email = $1
        """,
        normalized_email,
    )
    if not user:
        raise HTTPException(status_code=400, detail="Email hoặc mã xác thực không hợp lệ!")

    if user["email_verified"]:
        # No token here: the code is not checked for verified accounts.
        return EmailVerificationResponse(
            message="Email đã được xác thực. Vui lòng đăng nhập.",
            verified=True,
        )

    fail_key = f"verify:{normalized_email}"
    too_many = HTTPException(status_code=400, detail="Nhập sai quá nhiều lần, vui lòng yêu cầu mã mới.")
    # Checked before comparing (no await in between): parallel guesses and resends can't beat the limit.
    if _failure_count(fail_key, 600) >= 5:
        raise too_many
    stored_code = user["verification_code"] or ""
    if (
        not hmac.compare_digest(stored_code.encode(), normalized_code.encode())
        or not stored_code
        or not user["verification_code_expires"]
    ):
        _record_failure(fail_key)
        if _failure_count(fail_key, 600) >= 5:
            await db.execute(
                "UPDATE users SET verification_code = NULL WHERE id = $1", user["id"]
            )
            raise too_many
        raise HTTPException(status_code=400, detail="Email hoặc mã xác thực không hợp lệ!")

    if user["verification_code_expires"] < _utcnow():
        raise HTTPException(status_code=400, detail="Mã xác thực đã hết hạn. Vui lòng yêu cầu gửi lại mã mới!")

    _failures.pop(fail_key, None)
    await db.execute(
        """
        UPDATE users
        SET email_verified = TRUE,
            verification_code = NULL,
            verification_code_expires = NULL,
            updated_at = NOW()
        WHERE id = $1
        """,
        user["id"],
    )
    activated_from_invite = await _activate_admin_invite_if_needed(db, user["email"])
    await _ensure_primary_admin_privilege(db, user["email"])
    current_user = await _load_user_out_by_email(db, user["email"])

    _set_session_cookie(
        response, create_access_token(data={"sub": user["email"], "token_version": user["token_version"]})
    )
    return EmailVerificationResponse(
        message=(
            "Xác thực email thành công. Tài khoản admin đã được kích hoạt."
            if activated_from_invite or current_user.is_primary_admin
            else "Xác thực email thành công."
        ),
        verified=True,
        is_admin=current_user.is_admin,
    )


@router.post("/resend-verification-code", response_model=VerificationDeliveryResponse)
async def resend_verification_code(
    req: ResendVerificationCodeRequest,
    db: asyncpg.Connection = Depends(get_db),
):
    normalized_email = req.email.strip().lower()
    user = await db.fetchrow(
        """
        SELECT id, email, email_verified, verification_code_sent_at
        FROM users
        WHERE email = $1
        """,
        normalized_email,
    )
    if not user:
        return VerificationDeliveryResponse(
            message="Nếu email tồn tại, mã xác thực mới sẽ được gửi.",
            resend_available_in_seconds=0,
        )

    if user["email_verified"]:
        return VerificationDeliveryResponse(
            message="Email này đã được xác thực.",
            resend_available_in_seconds=0,
        )

    cooldown_remaining = _resend_cooldown_remaining(user["verification_code_sent_at"])
    if cooldown_remaining > 0:
        return JSONResponse(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            headers={"Retry-After": str(cooldown_remaining)},
            content={
                "detail": f"Vui lòng chờ {cooldown_remaining} giây trước khi yêu cầu gửi lại mã mới.",
                "retry_after_seconds": cooldown_remaining,
            },
        )

    code, _ = await _issue_verification_code(db, user_id=user["id"])
    if settings.email_delivery_mode.lower() == "smtp":
        success_message = "Mã xác thực mới đã được gửi đến email của bạn."
    else:
        success_message = (
            "Máy chủ hiện chưa bật gửi email thật; mã xác thực mới đang được ghi vào backend logs để kiểm thử."
        )

    try:
        await send_verification_email(user["email"], code)
        await _mark_verification_code_sent(db, user_id=user["id"])
    except Exception:
        logger.exception("Failed to deliver verification email for %s during resend", user["email"])
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "detail": (
                    "Đã tạo mã mới nhưng chưa gửi được email. "
                    "Vui lòng kiểm tra cấu hình SMTP rồi thử lại."
                ),
                "retry_after_seconds": 0,
            },
        )

    return VerificationDeliveryResponse(
        message=success_message,
        resend_available_in_seconds=settings.verification_resend_cooldown_seconds,
    )


# 4. Forgot Password (Demo Flow)
@router.post("/forgot-password")
async def forgot_password(req: ForgotPasswordRequest, db: asyncpg.Connection = Depends(get_db)):
    normalized_email = _normalize_email(req.email)
    # At most 3 reset emails per address per hour; same reply either way so nothing leaks.
    fail_key = f"forgot:{normalized_email}"
    if _failure_count(fail_key, 3600) >= 3:
        return {"message": "Nếu email hợp lệ, hướng dẫn đặt lại mật khẩu sẽ được gửi đến hộp thư của bạn."}
    _record_failure(fail_key)
    user = await db.fetchrow(
        "SELECT id, email, provider FROM users WHERE email = $1",
        normalized_email,
    )
    provider = user.get("provider") if user else None
    if not user or (provider or "local") != "local":
        return {"message": "Nếu email hợp lệ, hướng dẫn đặt lại mật khẩu sẽ được gửi đến hộp thư của bạn."}

    reset_token = secrets.token_urlsafe(32)
    expires = datetime.now(timezone.utc) + timedelta(hours=1)
    reset_link = _frontend_reset_password_link(reset_token)

    await db.execute(
        "UPDATE users SET reset_token = $1, reset_token_expires = $2 WHERE id = $3",
        _hash_reset_token(reset_token), expires, user["id"]
    )

    try:
        await send_password_reset_email(user["email"], reset_link)
    except Exception:
        logger.exception("Failed to deliver password reset email for %s", user["email"])
        return {
            "message": (
                "Yêu cầu đặt lại mật khẩu đã được ghi nhận nhưng chưa thể gửi email lúc này. "
                "Vui lòng kiểm tra cấu hình email và thử lại."
            )
        }

    return {"message": "Nếu email hợp lệ, hướng dẫn đặt lại mật khẩu sẽ được gửi đến hộp thư của bạn."}


# 5. Reset Password
@router.post("/reset-password")
async def reset_password(req: ResetPasswordRequest, db: asyncpg.Connection = Depends(get_db)):
    user = await db.fetchrow(
        "SELECT id, reset_token_expires FROM users WHERE reset_token = $1",
        _hash_reset_token(req.token)
    )
    
    if not user:
        raise HTTPException(status_code=400, detail="Token không hợp lệ hoặc không tồn tại!")
        
    if user["reset_token_expires"] < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Token đã hết hạn!")
        
    hashed_pwd = hash_password(req.new_password)
    await db.execute(
        "UPDATE users SET password_hash = $1, reset_token = NULL, reset_token_expires = NULL, "
        "token_version = token_version + 1 WHERE id = $2",
        hashed_pwd, user["id"]
    )
        
    return {"message": "Mật khẩu đã được cập nhật thành công!"}


# ─── OAuth2 Logic ─────────────────────────────────────────────────────────────

async def process_oauth_login(
    db: asyncpg.Connection, email: str, provider: str, provider_id: str, full_name: Optional[str] = None
) -> str:
    """Chỉ cho OAuth đăng nhập vào account đã tồn tại và trả về JWT."""
    normalized_email = _normalize_email(email)
    await _activate_admin_invite_if_needed(db, normalized_email)
    await _ensure_primary_admin_privilege(db, normalized_email)

    user = await db.fetchrow("SELECT id, email, is_admin, email_verified FROM users WHERE email = $1", normalized_email)
    
    if not user:
        raise HTTPException(
            status_code=404,
            detail=(
                "Tài khoản chưa tồn tại trong hệ thống. "
                "Vui lòng đăng ký trước, sau đó mới đăng nhập bằng Google."
            ),
        )

    if not user["email_verified"]:
        await _neutralize_credentials(db, user["id"])

    # Update provider info if needed (link account); re-read the version, _neutralize_credentials may have bumped it.
    token_version = await db.fetchval(
        """
        UPDATE users
        SET provider = $1,
            provider_id = $2,
            email_verified = TRUE,
            verification_code = NULL,
            verification_code_expires = NULL,
            updated_at = NOW()
        WHERE id = $3
        RETURNING token_version
        """,
        provider, provider_id, user["id"]
    )

    # Generate JWT
    access_token_expires = timedelta(minutes=settings.access_token_expire_minutes)
    access_token = create_access_token(
        data={"sub": user["email"], "token_version": token_version}, expires_delta=access_token_expires
    )
    return access_token


async def process_oauth_signup(
    db: asyncpg.Connection,
    email: str,
    provider: str,
    provider_id: str,
    full_name: Optional[str] = None,
) -> dict[str, object]:
    normalized_email = _normalize_email(email)
    await _activate_admin_invite_if_needed(db, normalized_email)
    await _ensure_primary_admin_privilege(db, normalized_email)

    user = await db.fetchrow(
        """
        SELECT id, email, is_admin, email_verified, verification_code_sent_at
        FROM users
        WHERE email = $1
        """,
        normalized_email,
    )

    if user and user["email_verified"]:
        access_token = await process_oauth_login(db, normalized_email, provider, provider_id, full_name)
        return {"action": "login", "access_token": access_token}


    if user is None:
        generated_password = hash_password(secrets.token_urlsafe(32))
        user = await db.fetchrow(
            """
            INSERT INTO users (
                email,
                password_hash,
                full_name,
                email_verified,
                plan_tier,
                plan_status,
                provider,
                provider_id
            )
            VALUES ($1, $2, $3, FALSE, 'free_trial', 'active', $4, $5)
            RETURNING id, email, is_admin, email_verified, verification_code_sent_at
            """,
            normalized_email,
            generated_password,
            full_name,
            provider,
            provider_id,
        )
    else:
        await _neutralize_credentials(db, user["id"])
        await db.execute(
            """
            UPDATE users
            SET full_name = COALESCE($1, full_name),
                provider = $2,
                provider_id = $3,
                updated_at = NOW()
            WHERE id = $4
            """,
            full_name,
            provider,
            provider_id,
            user["id"],
        )

    cooldown_remaining = _resend_cooldown_remaining(user["verification_code_sent_at"])
    if cooldown_remaining > 0:
        return {
            "action": "verify",
            "email": normalized_email,
            "message": "Mã xác thực gần nhất vẫn còn hiệu lực. Hãy kiểm tra email của bạn để tiếp tục.",
            "resend_available_in_seconds": cooldown_remaining,
        }

    code, _ = await _issue_verification_code(db, user_id=user["id"])
    resend_available_in_seconds = 0
    message = _verification_delivery_message()

    try:
        await send_verification_email(normalized_email, code)
        await _mark_verification_code_sent(db, user_id=user["id"])
        resend_available_in_seconds = settings.verification_resend_cooldown_seconds
    except Exception:
        logger.exception("Failed to deliver verification email for %s during OAuth signup", normalized_email)
        message = (
            "Tài khoản đã được tạo nhưng chưa thể gửi email xác thực. "
            "Vui lòng dùng chức năng gửi lại mã sau khi cấu hình email hoàn tất."
        )

    return {
        "action": "verify",
        "email": normalized_email,
        "message": message,
        "resend_available_in_seconds": resend_available_in_seconds,
    }


# Google OAuth
OAUTH_STATE_COOKIE = "oauth_state"


@router.get("/oauth/google")
async def google_login(response: Response, mode: str = "login"):
    client_id = settings.google_client_id
    if not client_id:
        raise HTTPException(status_code=500, detail="Google Client ID chưa được cấu hình")
    oauth_mode = _normalize_oauth_mode(mode)
    redirect_uri = f"{settings.api_public_url}/auth/oauth/google/callback"
    scope = "openid email profile"
    nonce = secrets.token_urlsafe(16)
    # Binds the callback to this browser (login-CSRF defence).
    response.set_cookie(
        OAUTH_STATE_COOKIE, nonce, max_age=600, httponly=True, secure=True, samesite="lax", path="/"
    )
    auth_url = (
        f"https://accounts.google.com/o/oauth2/v2/auth?response_type=code"
        f"&client_id={client_id}&redirect_uri={redirect_uri}&scope={scope}&state={quote(f'{oauth_mode}.{nonce}')}"
    )
    return {"url": auth_url}


@router.get("/oauth/google/callback")
async def google_callback(
    request: Request, code: str | None = None, state: str = "login", db: asyncpg.Connection = Depends(get_db)
):
    mode, _, nonce = state.partition(".")
    cookie = request.cookies.get(OAUTH_STATE_COOKIE) or ""
    if not code:  # user cancelled at Google (?error=access_denied)
        result = _oauth_error_redirect("google", "Bạn đã huỷ đăng nhập Google.")
    elif nonce and cookie and secrets.compare_digest(nonce.encode(), cookie.encode()):
        result = await _google_callback(code, mode, db)
    else:
        result = _oauth_error_redirect("google", "Phiên đăng nhập Google không hợp lệ. Vui lòng thử lại.")
    result.delete_cookie(OAUTH_STATE_COOKIE, path="/", secure=True, httponly=True, samesite="lax")
    return result


async def _google_callback(code: str, state: str, db: asyncpg.Connection) -> RedirectResponse:
    client_id = settings.google_client_id
    client_secret = settings.google_client_secret
    redirect_uri = f"{settings.api_public_url}/auth/oauth/google/callback"
    provider_email: str | None = None
    oauth_mode = _normalize_oauth_mode(state)

    try:
        async with httpx.AsyncClient() as client:
            token_res = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "code": code,
                    "client_id": client_id,
                    "client_secret": client_secret,
                    "redirect_uri": redirect_uri,
                    "grant_type": "authorization_code",
                },
            )
            if token_res.status_code != 200:
                raise HTTPException(status_code=400, detail="Lỗi khi xác thực với Google")

            token_data = token_res.json()

            user_res = await client.get(
                "https://www.googleapis.com/oauth2/v2/userinfo",
                headers={"Authorization": f"Bearer {token_data['access_token']}"},
            )
            user_info = user_res.json()

        provider_email = user_info.get("email")
        if not provider_email:
            raise HTTPException(status_code=400, detail="Không lấy được email từ Google")

        if user_info.get("verified_email") is not True:
            raise HTTPException(status_code=400, detail="Email Google chưa được xác minh.")

        if oauth_mode == "signup":
            signup_result = await process_oauth_signup(
                db, provider_email, "google", user_info["id"], user_info.get("name")
            )
            if signup_result["action"] == "login":
                redirect = RedirectResponse(f"{settings.frontend_public_url}/oauth/callback")
                _set_session_cookie(redirect, signup_result["access_token"])
                return redirect
            return _oauth_verification_redirect(
                email=str(signup_result["email"]),
                message=str(signup_result["message"]),
                resend_available_in_seconds=int(signup_result["resend_available_in_seconds"]),
            )

        access_token = await process_oauth_login(
            db, provider_email, "google", user_info["id"], user_info.get("name")
        )
        redirect = RedirectResponse(f"{settings.frontend_public_url}/oauth/callback")
        _set_session_cookie(redirect, access_token)
        return redirect
    except HTTPException as exc:
        detail = str(exc.detail)
        return _oauth_error_redirect(
            "google",
            detail,
            email=provider_email,
            admin_restricted="admin" in detail.lower(),
            signup_required=exc.status_code == 404,
        )
    except Exception:
        logger.exception("Unexpected Google OAuth callback failure")
        return _oauth_error_redirect("google", "Không thể đăng nhập với Google lúc này.")


