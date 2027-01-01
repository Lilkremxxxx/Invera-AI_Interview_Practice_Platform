from __future__ import annotations

import os
from dataclasses import dataclass
from functools import cached_property
from pathlib import Path

from dotenv import load_dotenv


BE_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BE_DIR.parent
ENV_PATH = BE_DIR / ".env"

load_dotenv(dotenv_path=ENV_PATH)


def _split_csv(value: str | None) -> list[str]:
    if not value:
        return []
    return [item.strip().rstrip("/") for item in value.split(",") if item.strip()]


@dataclass(frozen=True)
class Settings:
    project_root: Path = PROJECT_ROOT
    backend_dir: Path = BE_DIR
    env_path: Path = ENV_PATH
    api_prefix: str = os.getenv("API_PREFIX", "/api")
    backend_host: str = os.getenv("BACKEND_HOST", "127.0.0.1")
    backend_port: int = int(os.getenv("BACKEND_PORT", "9000"))
    test_automation_enabled: bool = os.getenv("TEST_AUTOMATION_ENABLED", "false").lower() == "true"
    frontend_public_url: str = os.getenv("FRONTEND_URL", "https://invera.pp.ua")
    api_public_url: str = os.getenv("API_URL", "https://invera.pp.ua/api")
    pg_host: str | None = os.getenv("PG_HOST")
    pg_port: int = int(os.getenv("PG_PORT", "5432"))
    pg_dbname: str | None = os.getenv("PG_DBNAME")
    pg_user: str | None = os.getenv("PG_USER")
    pg_password: str | None = os.getenv("PG_PASSWORD")
    secret_key: str = os.getenv("SECRET_KEY", "")
    algorithm: str = os.getenv("ALGORITHM", "HS256")
    access_token_expire_minutes: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))
    google_client_id: str | None = os.getenv("GOOGLE_CLIENT_ID")
    google_client_secret: str | None = os.getenv("GOOGLE_CLIENT_SECRET")
    email_delivery_mode: str = os.getenv("EMAIL_DELIVERY_MODE", "log")
    smtp_host: str | None = os.getenv("SMTP_HOST")
    smtp_port: int = int(os.getenv("SMTP_PORT", "587"))
    smtp_username: str | None = os.getenv("SMTP_USERNAME")
    smtp_password: str | None = os.getenv("SMTP_PASSWORD")
    smtp_sender_email: str | None = os.getenv("SMTP_SENDER_EMAIL")
    smtp_sender_name: str = os.getenv("SMTP_SENDER_NAME", "Invera")
    smtp_use_tls: bool = os.getenv("SMTP_USE_TLS", "true").lower() == "true"
    smtp_use_ssl: bool = os.getenv("SMTP_USE_SSL", "false").lower() == "true"
    verification_code_ttl_minutes: int = int(os.getenv("VERIFICATION_CODE_TTL_MINUTES", "10"))
    verification_resend_cooldown_seconds: int = int(os.getenv("VERIFICATION_RESEND_COOLDOWN_SECONDS", "60"))
    primary_admin_emails_raw: str = os.getenv("PRIMARY_ADMIN_EMAILS", "")
    api_docs_enabled: bool = os.getenv("API_DOCS_ENABLED", "false").lower() == "true"
    deepseek_enabled: bool = os.getenv("DEEPSEEK_ENABLED", "false").lower() == "true"
    deepseek_api_base_url: str = os.getenv("DEEPSEEK_API_BASE_URL", "https://api.deepseek.com")
    deepseek_api_key: str | None = os.getenv("DEEPSEEK_API_KEY")
    deepseek_model: str = os.getenv("DEEPSEEK_MODEL", "deepseek-chat")
    deepseek_timeout_seconds: float = float(os.getenv("DEEPSEEK_TIMEOUT_SECONDS", "90"))
    deepseek_max_tokens: int = int(os.getenv("DEEPSEEK_MAX_TOKENS", "1800"))
    deepseek_temperature: float = float(os.getenv("DEEPSEEK_TEMPERATURE", "0.2"))
    deepseek_scoring_timeout_seconds: float = float(os.getenv("DEEPSEEK_SCORING_TIMEOUT_SECONDS", "20"))
    deepseek_scoring_max_tokens: int = int(os.getenv("DEEPSEEK_SCORING_MAX_TOKENS", "1800"))
    deepseek_qna_timeout_seconds: float = float(os.getenv("DEEPSEEK_QNA_TIMEOUT_SECONDS", "60"))
    deepseek_qna_max_tokens: int = int(os.getenv("DEEPSEEK_QNA_MAX_TOKENS", "3000"))
    deepseek_question_gen_timeout_seconds: float = float(os.getenv("DEEPSEEK_QUESTION_GEN_TIMEOUT_SECONDS", "18"))
    deepseek_question_gen_max_tokens: int = int(os.getenv("DEEPSEEK_QUESTION_GEN_MAX_TOKENS", "650"))
    payos_api_base_url: str = os.getenv("PAYOS_API_BASE_URL", "https://api-merchant.payos.vn")
    payos_client_id: str | None = os.getenv("PAYOS_CLIENT_ID")
    payos_api_key: str | None = os.getenv("PAYOS_API_KEY")
    payos_checksum_key: str | None = os.getenv("PAYOS_CHECKSUM_KEY")
    payos_return_url: str = os.getenv(
        "PAYOS_RETURN_URL",
        f"{os.getenv('API_URL', 'https://invera.pp.ua/api')}/billing/payos/return",
    )
    payos_cancel_url: str = os.getenv(
        "PAYOS_CANCEL_URL",
        f"{os.getenv('API_URL', 'https://invera.pp.ua/api')}/billing/payos/cancel",
    )
    payos_webhook_url: str = os.getenv(
        "PAYOS_WEBHOOK_URL",
        f"{os.getenv('API_URL', 'https://invera.pp.ua/api')}/billing/payos/webhook",
    )
    frontend_upgrade_url: str = os.getenv(
        "FRONTEND_UPGRADE_URL",
        f"{os.getenv('FRONTEND_URL', 'https://invera.pp.ua')}/app/upgrade",
    )
    frontend_reset_password_url: str = os.getenv(
        "FRONTEND_RESET_PASSWORD_URL",
        f"{os.getenv('FRONTEND_URL', 'https://invera.pp.ua')}/reset-password",
    )
    interview_stt_enabled: bool = os.getenv("INTERVIEW_STT_ENABLED", "true").lower() == "true"
    whisper_model_name: str = os.getenv("WHISPER_MODEL_NAME", "small")
    whisper_en_model_name: str = os.getenv("WHISPER_EN_MODEL_NAME", "small.en")
    interview_stt_language: str = os.getenv("INTERVIEW_STT_LANGUAGE", "auto")
    interview_stt_max_upload_mb: int = int(os.getenv("INTERVIEW_STT_MAX_UPLOAD_MB", "25"))
    interview_stt_concurrency: int = int(os.getenv("INTERVIEW_STT_CONCURRENCY", "1"))
    interview_stt_timeout_seconds: float = float(os.getenv("INTERVIEW_STT_TIMEOUT_SECONDS", "180"))
    interview_stt_temp_max_age_hours: float = float(os.getenv("INTERVIEW_STT_TEMP_MAX_AGE_HOURS", "24"))
    interview_stt_cleanup_enabled: bool = os.getenv("INTERVIEW_STT_CLEANUP_ENABLED", "true").lower() == "true"
    interview_stt_cleanup_max_tokens: int = int(os.getenv("INTERVIEW_STT_CLEANUP_MAX_TOKENS", "160"))
    interview_stt_realtime_enabled: bool = os.getenv("INTERVIEW_STT_REALTIME_ENABLED", "true").lower() == "true"
    interview_stt_realtime_chunk_ms: int = int(os.getenv("INTERVIEW_STT_REALTIME_CHUNK_MS", "1250"))
    interview_stt_realtime_min_chunk_bytes: int = int(os.getenv("INTERVIEW_STT_REALTIME_MIN_CHUNK_BYTES", "4096"))
    vosk_runtime_root_raw: str | None = os.getenv("VOSK_RUNTIME_ROOT")
    vosk_model_vi_dir_name: str = os.getenv("VOSK_MODEL_VI_DIR_NAME", "vosk-model-small-vn-0.4")
    vosk_model_en_dir_name: str = os.getenv("VOSK_MODEL_EN_DIR_NAME", "vosk-model-small-en-us-0.15")
    whisper_runtime_root_raw: str | None = os.getenv("WHISPER_RUNTIME_ROOT")
    interview_tts_enabled: bool = os.getenv("INTERVIEW_TTS_ENABLED", "true").lower() == "true"
    interview_tts_engine: str = os.getenv("INTERVIEW_TTS_ENGINE", "vieneu").lower()
    interview_tts_english_engine: str = os.getenv("INTERVIEW_TTS_ENGLISH_ENGINE", "kokoro").lower()
    interview_tts_script_language: str = os.getenv("INTERVIEW_TTS_SCRIPT_LANGUAGE", "vi").lower()
    interview_tts_concurrency: int = int(os.getenv("INTERVIEW_TTS_CONCURRENCY", "1"))
    interview_tts_max_chars: int = int(os.getenv("INTERVIEW_TTS_MAX_CHARS", "700"))
    deepseek_scoring_concurrency: int = int(os.getenv("DEEPSEEK_SCORING_CONCURRENCY", "3"))
    kitten_tts_voice: str = os.getenv("KITTEN_TTS_VOICE", "expr-voice-2-f")
    kitten_tts_speed: float = float(os.getenv("KITTEN_TTS_SPEED", "1.25"))
    kitten_tts_sample_rate: int = int(os.getenv("KITTEN_TTS_SAMPLE_RATE", "24000"))
    kitten_tts_max_chars: int = int(os.getenv("KITTEN_TTS_MAX_CHARS", "900"))
    kitten_tts_model: str = os.getenv("KITTEN_TTS_MODEL", "KittenML/kitten-tts-nano-0.8")
    vieneu_tts_mode: str = os.getenv("VIENEU_TTS_MODE", "turbo")
    vieneu_tts_voice: str | None = os.getenv("VIENEU_TTS_VOICE")
    kokoro_tts_model_path_raw: str | None = os.getenv("KOKORO_TTS_MODEL_PATH")
    kokoro_tts_voices_path_raw: str | None = os.getenv("KOKORO_TTS_VOICES_PATH")
    kokoro_tts_voice: str = os.getenv("KOKORO_TTS_VOICE", "af_sarah")
    kokoro_tts_speed: float = float(os.getenv("KOKORO_TTS_SPEED", "1.0"))
    kokoro_tts_language: str = os.getenv("KOKORO_TTS_LANGUAGE", "en-us")
    question_audio_dir_raw: str | None = os.getenv("QUESTION_AUDIO_DIR")
    gemini_live_enabled: bool = os.getenv("GEMINI_LIVE_ENABLED", "true").lower() == "true"
    gemini_live_api_key: str | None = os.getenv("GEMINI_LIVE_API_KEY")
    gemini_live_model: str = os.getenv("GEMINI_LIVE_MODEL", "gemini-3.1-flash-live-preview")
    gemini_live_voice: str = os.getenv("GEMINI_LIVE_VOICE", "Kore")
    gemini_live_timeout_seconds: float = float(os.getenv("GEMINI_LIVE_TIMEOUT_SECONDS", "45"))

    @cached_property
    def uploads_dir(self) -> Path:
        return self.project_root / "uploads"

    @cached_property
    def private_uploads_dir(self) -> Path:
        return self.project_root / "private_uploads"

    @cached_property
    def frontend_dist_dir(self) -> Path:
        return self.project_root / "FE" / "dist"

    @cached_property
    def primary_admin_emails(self) -> list[str]:
        return [email.lower() for email in _split_csv(self.primary_admin_emails_raw)]

    @cached_property
    def whisper_runtime_root(self) -> Path:
        if self.whisper_runtime_root_raw:
            return Path(self.whisper_runtime_root_raw)
        return self.project_root / ".runtime" / "whisper.cpp"

    @cached_property
    def vosk_runtime_root(self) -> Path:
        if self.vosk_runtime_root_raw:
            return Path(self.vosk_runtime_root_raw)
        backend_path = self.backend_dir / ".runtime" / "vosk"
        if backend_path.exists():
            return backend_path
        return self.project_root / ".runtime" / "vosk"


    @cached_property
    def vosk_model_vi_path(self) -> Path:
        large_path = self.vosk_runtime_root / "vosk-model-vn-0.4"
        if large_path.exists():
            return large_path
        return self.vosk_runtime_root / self.vosk_model_vi_dir_name


    @cached_property
    def vosk_model_en_path(self) -> Path:
        return self.vosk_runtime_root / self.vosk_model_en_dir_name

    @cached_property
    def kokoro_runtime_root(self) -> Path:
        return self.project_root / ".runtime" / "kokoro"

    @cached_property
    def kokoro_tts_model_path(self) -> Path:
        if self.kokoro_tts_model_path_raw:
            return Path(self.kokoro_tts_model_path_raw)
        return self.kokoro_runtime_root / "kokoro-v1.0.onnx"

    @cached_property
    def kokoro_tts_voices_path(self) -> Path:
        if self.kokoro_tts_voices_path_raw:
            return Path(self.kokoro_tts_voices_path_raw)
        return self.kokoro_runtime_root / "voices-v1.0.bin"

    @cached_property
    def whisper_repo_dir(self) -> Path:
        return self.whisper_runtime_root / "repo"

    @cached_property
    def whisper_cli_path(self) -> Path:
        return self.whisper_repo_dir / "build" / "bin" / "whisper-cli"

    @cached_property
    def whisper_models_dir(self) -> Path:
        return self.whisper_repo_dir / "models"

    @cached_property
    def whisper_model_path(self) -> Path:
        medium_path = self.whisper_models_dir / "ggml-medium.bin"
        if medium_path.exists():
            return medium_path
        return self.whisper_models_dir / f"ggml-{self.whisper_model_name}.bin"


    @cached_property
    def whisper_en_model_path(self) -> Path:
        return self.whisper_models_dir / f"ggml-{self.whisper_en_model_name}.bin"

    @cached_property
    def interview_stt_temp_dir(self) -> Path:
        return self.project_root / "tmp" / "interview-stt"

    @cached_property
    def interview_tts_dir(self) -> Path:
        return self.uploads_dir / "interview-tts"

    @cached_property
    def question_audio_dir(self) -> Path:
        if self.question_audio_dir_raw:
            return Path(self.question_audio_dir_raw)
        return self.private_uploads_dir / "question-audio"

    @cached_property
    def cors_allowed_origins(self) -> list[str]:
        explicit = _split_csv(os.getenv("CORS_ALLOWED_ORIGINS"))
        if explicit:
            return explicit

        return [
            "http://localhost:8080",
            "http://127.0.0.1:8080",
            "http://localhost:9000",
            "http://127.0.0.1:9000",
            "https://invera.pp.ua",
            "https://www.invera.pp.ua",
        ]


settings = Settings()
