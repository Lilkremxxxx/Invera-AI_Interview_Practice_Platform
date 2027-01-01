import dataclasses
import os
import sys
import uuid

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "BE"))

from app.api.endpoints.auth import get_current_user
from app.api.endpoints.sessions import router as sessions_router
from app.schemas.user import UserOut
from app.services import job_queue
from fake_queue_db import FakeQueueDb


class FakeMissingSessionDb:
    async def fetchrow(self, *args, **kwargs):
        return None


class FakeLiveAgentDb:
    async def fetchrow(self, *args, **kwargs):
        query = args[0] if args else ""
        if "FROM sessions" in query:
            return {
                "id": uuid.UUID("11111111-1111-1111-1111-111111111111"),
                "role": "frontend",
                "level": "junior",
                "mode": "live",
                "status": "IN_PROGRESS",
            }
        if "JOIN questions" in query:
            return {
                "id": 101,
                "text": "Tell me about a project you shipped.",
                "text_en": "Tell me about a project you shipped.",
                "text_vi": "Hãy kể về một dự án bạn đã triển khai.",
            }
        return None


def _build_user() -> UserOut:
    return UserOut(
        id=uuid.uuid4(),
        email="candidate@example.com",
        created_at="2026-05-05T00:00:00Z",
        full_name="Candidate",
        is_admin=False,
    )


def test_build_whisper_command_defaults_to_auto_language():
    from app.services.interview_stt import build_whisper_command
    from app.core.config import settings

    command = build_whisper_command(
        wav_path="/tmp/sample.wav",
        output_prefix="/tmp/out/sample",
    )

    assert command[0].endswith("whisper-cli")
    assert "-l" not in command
    assert "-m" in command
    assert any(f"ggml-{settings.whisper_model_name}.bin" in part for part in command)
    assert not any(f"ggml-{settings.whisper_en_model_name}.bin" in part for part in command)
    assert "-otxt" in command


def test_build_whisper_command_accepts_english_language():
    from app.services.interview_stt import build_whisper_command
    from app.core.config import settings

    command = build_whisper_command(
        wav_path="/tmp/sample.wav",
        output_prefix="/tmp/out/sample",
        language="en",
    )

    assert "-l" in command
    assert command[command.index("-l") + 1] == "en"
    assert any(f"ggml-{settings.whisper_en_model_name}.bin" in part for part in command)


def test_build_whisper_command_auto_uses_multilingual_model_and_no_language_flag():
    from app.services.interview_stt import build_whisper_command
    from app.core.config import settings

    command = build_whisper_command(
        wav_path="/tmp/sample.wav",
        output_prefix="/tmp/out/sample",
        language="auto",
    )

    assert "-l" not in command
    assert any(f"ggml-{settings.whisper_model_name}.bin" in part for part in command)
    assert not any(f"ggml-{settings.whisper_en_model_name}.bin" in part for part in command)


def test_build_whisper_command_uses_multilingual_model_for_vietnamese():
    from app.services.interview_stt import build_whisper_command
    from app.core.config import settings

    command = build_whisper_command(
        wav_path="/tmp/sample.wav",
        output_prefix="/tmp/out/sample",
        language="vi",
    )

    assert "-l" in command
    assert command[command.index("-l") + 1] == "vi"
    assert any(f"ggml-{settings.whisper_model_name}.bin" in part for part in command)
    assert not any(f"ggml-{settings.whisper_en_model_name}.bin" in part for part in command)


def test_build_whisper_command_rejects_unsupported_language():
    import pytest

    from app.services.interview_stt import build_whisper_command

    with pytest.raises(ValueError, match="Unsupported STT language"):
        build_whisper_command(
            wav_path="/tmp/sample.wav",
            output_prefix="/tmp/out/sample",
            language="fr",
        )


def test_answer_submit_accepts_output_language():
    from app.schemas.answer import AnswerSubmit

    payload = AnswerSubmit(
        question_id=1,
        answer_text="EventListener is an API for listening to events.",
        output_language="en",
    )

    assert payload.output_language == "en"


def test_session_stt_route_returns_session_not_found_for_missing_session():
    app = FastAPI()
    app.include_router(sessions_router, prefix="/api/sessions")

    async def override_db():
        yield FakeMissingSessionDb()

    app.dependency_overrides[get_current_user] = _build_user
    app.dependency_overrides[sessions_router.dependencies[0].dependency if sessions_router.dependencies else get_current_user] = _build_user

    from app.db.session import get_db

    app.dependency_overrides[get_db] = override_db

    client = TestClient(app)
    response = client.post(
        f"/api/sessions/{uuid.uuid4()}/stt",
        files={"audio": ("answer.webm", b"stub-audio", "audio/webm")},
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Session không tồn tại"


def test_answer_submit_accepts_telemetry_data():
    from app.schemas.answer import AnswerSubmit

    payload = AnswerSubmit(
        question_id=1,
        answer_text="EventListener is an API for listening to events.",
        telemetry_data={
            "gazeRatio": 0.8,
            "smileRatio": 0.3,
            "slouchRatio": 0.1,
            "handGestures": 5,
            "fidgetRatio": 0.2
        }
    )

    assert payload.telemetry_data["gazeRatio"] == 0.8
    assert payload.telemetry_data["handGestures"] == 5


def test_live_agent_websocket_streams_prompt_events(monkeypatch):
    from app.api.endpoints import sessions as sessions_endpoint

    app = FastAPI()
    app.include_router(sessions_router, prefix="/api/sessions")

    async def override_db():
        yield FakeLiveAgentDb()

    async def fake_authenticate_ws_user(websocket, db):
        return _build_user()

    async def fake_stream_agent_prompt(*, role, level, question_text, language="vi"):
        assert role == "frontend"
        assert level == "junior"
        assert question_text == "Tell me about a project you shipped."
        assert language == "en"
        yield {"type": "agent_status", "status": "speaking"}
        yield {"type": "agent_transcript", "text": "Tell me about a project you shipped."}
        yield {"type": "agent_audio", "audio": "cGNhbQ=="}
        yield {"type": "agent_status", "status": "idle"}
        yield {"type": "turn_complete"}

    monkeypatch.setattr(sessions_endpoint, "_authenticate_ws_user", fake_authenticate_ws_user)
    monkeypatch.setattr(sessions_endpoint, "stream_agent_prompt", fake_stream_agent_prompt)

    from app.db.session import get_db

    app.dependency_overrides[get_db] = override_db

    client = TestClient(app)
    with client.websocket_connect(
        "/api/sessions/11111111-1111-1111-1111-111111111111/live-agent?token=test"
    ) as websocket:
        ready_payload = websocket.receive_json()
        websocket.send_json({"type": "ask", "questionId": 101, "language": "en"})
        speaking_payload = websocket.receive_json()
        transcript_payload = websocket.receive_json()
        audio_payload = websocket.receive_json()
        idle_payload = websocket.receive_json()
        turn_complete_payload = websocket.receive_json()

    assert ready_payload == {"type": "ready"}
    assert speaking_payload == {"type": "agent_status", "status": "speaking"}
    assert transcript_payload == {"type": "agent_transcript", "text": "Tell me about a project you shipped."}
    assert audio_payload == {"type": "agent_audio", "audio": "cGNhbQ=="}
    assert idle_payload == {"type": "agent_status", "status": "idle"}
    assert turn_complete_payload == {"type": "turn_complete"}


def test_resample_pcm_to_16k():
    from app.services.interview_stt_realtime import _resample_pcm_to_16k
    import struct
    
    # 1. 16000Hz should return immediately unchanged
    dummy_data = b"abcdef"
    assert _resample_pcm_to_16k(dummy_data, 16000) == dummy_data
    
    # 2. Resampling from 48000Hz to 16000Hz (3x reduction)
    # Generate 6 samples
    samples = [0, 100, 200, 300, 400, 500]
    pcm_in = struct.pack("<6h", *samples)
    pcm_out = _resample_pcm_to_16k(pcm_in, 48000)
    
    # Expected output size should be 2 samples (since ratio is 1/3)
    out_samples = struct.unpack("<2h", pcm_out)
    assert len(out_samples) == 2
    assert out_samples[0] == 0
    assert out_samples[1] == 300


def test_transcribe_audio_bytes_stops_a_hung_converter(monkeypatch):
    import dataclasses
    import subprocess
    import time

    import pytest

    from app.services import interview_stt

    monkeypatch.setattr(interview_stt, "ensure_interview_stt_runtime", lambda: None)
    monkeypatch.setattr(
        interview_stt,
        "settings",
        dataclasses.replace(interview_stt.settings, interview_stt_timeout_seconds=0.3),
    )
    real_run = subprocess.run

    def hung_run(command, **kwargs):
        return real_run([sys.executable, "-c", "import time; time.sleep(30)"], **kwargs)

    monkeypatch.setattr(interview_stt.subprocess, "run", hung_run)

    started = time.monotonic()
    with pytest.raises(subprocess.TimeoutExpired):
        interview_stt.transcribe_audio_bytes(audio_bytes=b"stub-audio", original_filename="answer.webm")

    assert time.monotonic() - started < 10


@pytest.fixture
def stt_client(monkeypatch, tmp_path):
    from app.api.endpoints import sessions as sessions_endpoint
    from app.db.session import get_db

    monkeypatch.setattr(job_queue, "settings", dataclasses.replace(job_queue.settings, project_root=tmp_path))
    app = FastAPI()
    app.include_router(sessions_router, prefix="/api/sessions")
    db, user = FakeQueueDb(), _build_user()
    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[get_db] = lambda: db
    return TestClient(app), sessions_endpoint, db


def test_session_stt_route_limits_uploads_per_user(monkeypatch, stt_client):
    client, sessions_endpoint, db = stt_client
    monkeypatch.setattr(sessions_endpoint, "STT_UPLOADS_PER_USER", 2)
    files = {"audio": ("answer.webm", b"stub-audio", "audio/webm")}
    url = f"/api/sessions/{uuid.uuid4()}/stt"

    assert client.post(url, files=files).status_code == 200
    assert client.post(url, files=files).status_code == 200
    blocked = client.post(url, files=files)

    assert blocked.status_code == 429
    assert int(blocked.headers["Retry-After"]) > 0


def test_session_video_route_shares_the_upload_limit(monkeypatch, stt_client):
    client, sessions_endpoint, db = stt_client
    monkeypatch.setattr(sessions_endpoint, "STT_UPLOADS_PER_USER", 1)
    session_id = uuid.uuid4()

    first = client.post(
        f"/api/sessions/{session_id}/stt",
        files={"audio": ("answer.webm", b"stub-audio", "audio/webm")},
    )
    second = client.post(
        f"/api/sessions/{session_id}/answer-video",
        files={"video": ("answer.webm", b"stub-video", "video/webm")},
    )

    assert first.status_code == 200
    assert second.status_code == 429


def test_session_stt_route_rejects_uploads_when_queue_is_full(monkeypatch, stt_client):
    client, sessions_endpoint, db = stt_client
    for _ in range(sessions_endpoint.STT_MAX_PENDING):
        db.add_job("video")

    response = client.post(
        f"/api/sessions/{uuid.uuid4()}/stt",
        files={"audio": ("answer.webm", b"stub-audio", "audio/webm")},
    )

    assert response.status_code == 503
    assert response.headers["Retry-After"]


def test_session_video_route_rejects_oversized_telemetry(stt_client):
    from app.schemas.answer import MAX_TELEMETRY_BYTES

    client, _, _ = stt_client
    response = client.post(
        f"/api/sessions/{uuid.uuid4()}/answer-video",
        files={"video": ("answer.webm", b"stub-video", "video/webm")},
        data={"telemetry_data": "x" * (MAX_TELEMETRY_BYTES + 1)},
    )

    assert response.status_code == 422


def test_answer_submit_rejects_oversized_answer_text():
    import pytest
    from pydantic import ValidationError

    from app.schemas.answer import MAX_ANSWER_TEXT_CHARS, AnswerSubmit, FollowUpSubmit

    too_long = "a" * (MAX_ANSWER_TEXT_CHARS + 1)
    with pytest.raises(ValidationError):
        AnswerSubmit(question_id=1, answer_text=too_long)
    with pytest.raises(ValidationError):
        FollowUpSubmit(answer_text=too_long)
    assert AnswerSubmit(question_id=1, answer_text="a" * MAX_ANSWER_TEXT_CHARS)


def test_answer_submit_rejects_oversized_telemetry_data():
    import pytest
    from pydantic import ValidationError

    from app.schemas.answer import MAX_TELEMETRY_BYTES, AnswerSubmit, FollowUpSubmit

    too_big = {"frames": "x" * MAX_TELEMETRY_BYTES}
    with pytest.raises(ValidationError):
        AnswerSubmit(question_id=1, answer_text="ok", telemetry_data=too_big)
    with pytest.raises(ValidationError):
        FollowUpSubmit(answer_text="ok", telemetry_data=too_big)
