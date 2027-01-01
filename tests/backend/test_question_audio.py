import json
import os
import shutil
import subprocess
import sys
import uuid
import wave
from datetime import datetime, timezone

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "BE"))

import build_question_audio as script
from app.api.endpoints.auth import get_current_user
from app.api.endpoints.question_audio import router
from app.core.config import settings
from app.db.session import get_db
from app.schemas.user import UserOut
from app.services import interview_tts, question_audio
from app.services.question_audio import bank_clips, build_clip, clip_for_question

VI = "Hãy kể về một dự án bạn đã triển khai."
EN = "Tell me about a project you shipped."
OWNER = uuid.UUID("22222222-2222-2222-2222-222222222222")
SESSION = uuid.UUID("11111111-1111-1111-1111-111111111111")


def question(text=EN, text_en=EN, text_vi=VI, **extra):
    return {"text": text, "text_en": text_en, "text_vi": text_vi, **extra}


@pytest.fixture
def audio_dir(tmp_path, monkeypatch):
    folder = tmp_path / "question-audio"
    values = {
        "question_audio_dir": folder,
        "interview_tts_engine": "vieneu",
        "interview_tts_english_engine": "kokoro",
        "vieneu_tts_voice": None,
        "kokoro_tts_voice": "af_sarah",
        "kokoro_tts_speed": 1.0,
    }
    for name, value in values.items():
        monkeypatch.setitem(settings.__dict__, name, value)
    return folder


@pytest.fixture
def spoken(audio_dir, monkeypatch):
    """Fake engines and encoder; returns the (engine, text) pairs that were spoken."""
    calls = []

    def fake(engine):
        def generate(text, output_path):
            calls.append((engine, text))
            output_path.write_bytes(b"wav " * 500)

        return generate

    for engine in ("vieneu", "kokoro", "kitten"):
        monkeypatch.setattr(interview_tts, f"_{engine}_generate_to_file", fake(engine))
    monkeypatch.setattr(question_audio, "_encode_mp3", lambda wav, mp3: mp3.write_bytes(b"mp3 " * 100))
    return calls


@pytest.fixture
def bank(monkeypatch):
    rows = [question(), question("React là gì?", "React là gì?", "React là gì?")]

    async def load_bank():
        return rows

    monkeypatch.setattr(script, "load_bank", load_bank)
    monkeypatch.setattr(script.shutil, "which", lambda name: name)
    monkeypatch.setattr(script, "lower_priority", lambda: None)
    return rows


def files(folder):
    return sorted(path.name for path in folder.iterdir()) if folder.exists() else []


# --- which clip ---


def test_name_changes_with_text_language_voice_and_speed(audio_dir, monkeypatch):
    names = {clip_for_question(question(), "en").path, clip_for_question(question(), "vi").path}
    names.add(clip_for_question(question(text_en=EN + " Why?"), "en").path)
    monkeypatch.setitem(settings.__dict__, "kokoro_tts_voice", "am_adam")
    names.add(clip_for_question(question(), "en").path)
    monkeypatch.setitem(settings.__dict__, "kokoro_tts_speed", 1.2)
    names.add(clip_for_question(question(), "en").path)
    monkeypatch.setitem(settings.__dict__, "interview_tts_english_engine", "kitten")
    names.add(clip_for_question(question(), "en").path)
    assert len(names) == 6


def test_name_ignores_spacing_and_unicode_composition(audio_dir):
    import unicodedata

    same = question(text_vi=f"  {unicodedata.normalize('NFD', VI)} \n")
    assert clip_for_question(same, "vi") == clip_for_question(question(), "vi")


def test_voice_follows_the_text_when_a_column_is_not_translated_yet(audio_dir):
    untranslated = question(VI, VI, VI)
    assert clip_for_question(untranslated, "en").engine == "vieneu"
    assert bank_clips([untranslated]) == [clip_for_question(untranslated, "vi")]


def test_falls_back_to_the_shared_text_like_the_screen_does(audio_dir):
    assert clip_for_question(question(EN, None, None), "vi").text == EN
    assert clip_for_question(question("", None, " "), "vi") is None


# --- building ---


def test_build_writes_the_clip_and_nothing_else(audio_dir, spoken):
    clip = clip_for_question(question(), "vi")
    assert not clip.is_ready()
    build_clip(clip)
    assert clip.is_ready()
    assert files(audio_dir) == [clip.path.name]
    assert spoken == [("vieneu", VI)]


@pytest.mark.parametrize("error", [KeyboardInterrupt, RuntimeError])
def test_interrupted_write_leaves_no_usable_file(audio_dir, spoken, monkeypatch, error):
    def half(wav, mp3):
        mp3.write_bytes(b"half")
        raise error

    monkeypatch.setattr(question_audio, "_encode_mp3", half)
    clip = clip_for_question(question(), "vi")
    with pytest.raises(error):
        build_clip(clip)
    assert not clip.is_ready()
    assert files(audio_dir) == []


def test_empty_recording_is_refused(audio_dir, spoken, monkeypatch):
    monkeypatch.setattr(interview_tts, "_vieneu_generate_to_file", lambda text, path: path.write_bytes(b"RIFF" * 11))
    clip = clip_for_question(question(), "vi")
    with pytest.raises(RuntimeError, match="no audio"):
        build_clip(clip)
    assert not clip.is_ready()


def test_vieneu_failure_is_not_replaced_by_another_voice(audio_dir, spoken, monkeypatch):
    def broken(text, path):
        raise RuntimeError("VieNeu is down")

    monkeypatch.setattr(interview_tts, "_vieneu_generate_to_file", broken)
    with pytest.raises(RuntimeError, match="VieNeu is down"):
        build_clip(clip_for_question(question(), "vi"))
    assert spoken == []


@pytest.mark.skipif(not (shutil.which("ffmpeg") and shutil.which("ffprobe")), reason="needs ffmpeg")
def test_real_ffmpeg_makes_a_mono_mp3(tmp_path):
    wav, mp3 = tmp_path / "in.wav", tmp_path / "out.mp3"
    with wave.open(str(wav), "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(24000)
        out.writeframes(os.urandom(2 * 24000 * 2))
    question_audio._encode_mp3(wav, mp3)
    probe = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "stream=codec_name,channels", "-of", "json", str(mp3)],
        check=True, capture_output=True, text=True,
    )
    assert json.loads(probe.stdout)["streams"] == [{"codec_name": "mp3", "channels": 1}]
    assert 11_000 < mp3.stat().st_size < 14_000  # 2 s at 48 kbit/s


# --- script ---


def test_rerun_only_builds_what_is_missing(audio_dir, spoken, bank):
    assert script.main(["--limit", "1"]) == 0
    assert len(spoken) == 1
    assert script.main([]) == 0
    assert len(spoken) == 3
    assert script.main([]) == 0
    assert len(spoken) == 3
    bank[0]["text_en"] = EN + " What went wrong?"
    assert script.main([]) == 0
    assert spoken[3:] == [("kokoro", EN + " What went wrong?")]


def test_language_builds_one_voice_only(audio_dir, spoken, bank):
    assert script.main(["--language", "en"]) == 0
    assert spoken == [("kokoro", EN)]


def test_dry_run_loads_no_engine_and_writes_nothing(audio_dir, bank, monkeypatch, capsys):
    def forbidden():
        raise AssertionError("dry run must not load a model")

    for loader in ("_load_vieneu_model", "_load_kokoro_model", "_load_kitten_model"):
        monkeypatch.setattr(interview_tts, loader, forbidden)
    assert script.main(["--dry-run"]) == 0
    out = capsys.readouterr().out
    assert "2 questions, 3 clips, 0 ready, 3 missing" in out
    assert str(len(VI) + len(EN) + len("React là gì?")) in out
    assert not audio_dir.exists()


def test_one_bad_question_does_not_stop_the_rest(audio_dir, spoken, bank, monkeypatch):
    good = interview_tts._vieneu_generate_to_file

    def picky(text, path):
        if text == VI:
            raise RuntimeError("cannot read this one")
        good(text, path)

    monkeypatch.setattr(interview_tts, "_vieneu_generate_to_file", picky)
    assert script.main([]) == 1
    assert len(files(audio_dir)) == 2


def test_gives_up_when_the_engine_is_broken(audio_dir, bank, monkeypatch):
    tries = []

    def broken(text, path):
        tries.append(text)
        raise RuntimeError("not installed")

    monkeypatch.setattr(interview_tts, "_vieneu_generate_to_file", broken)
    bank[:] = [question(f"Câu hỏi số {n}?", None, None) for n in range(10)]
    assert script.main([]) == 1
    assert len(tries) == 3


def test_stops_at_once_without_ffmpeg(audio_dir, spoken, bank, monkeypatch):
    monkeypatch.setattr(script.shutil, "which", lambda name: None)
    with pytest.raises(SystemExit, match="ffmpeg"):
        script.main([])
    assert spoken == []


def test_prune_lists_first_and_deletes_only_stale_clips_when_confirmed(audio_dir, spoken, bank, capsys):
    script.main([])
    stale = clip_for_question(question(), "en").path
    bank[0]["text_en"] = "A new question?"
    other = audio_dir / "notes.txt"
    other.write_text("keep me")

    # --language must not make the other language look unused.
    assert script.main(["--prune", "--language", "vi"]) == 0
    assert stale.name in capsys.readouterr().out
    assert stale.exists()

    assert script.main(["--prune", "--yes"]) == 0
    assert not stale.exists()
    assert other.exists()
    assert len(files(audio_dir)) == 3
    assert len(spoken) == 3


def test_prune_refuses_an_empty_bank(audio_dir, spoken, bank):
    script.main([])
    bank.clear()
    with pytest.raises(SystemExit, match="empty"):
        script.main(["--prune", "--yes"])
    assert len(files(audio_dir)) == 3


@pytest.mark.parametrize("argv", [["--yes"], ["--dry-run", "--prune"], ["--limit", "0"]])
def test_rejects_unclear_options(argv):
    with pytest.raises(SystemExit):
        script.main(argv)


# --- route ---


class FakeDb:
    """Applies the filters of the route's query, and fails if the query drops one of them."""

    def __init__(self, language="vi", custom_questions=None):
        self.language = language
        self.custom_questions = custom_questions
        self.questions = {90: question(user_id=None), 91: question(user_id=OWNER), 92: question(user_id=None)}
        self.question_set = {90, 91}

    async def fetchrow(self, sql, session_id, question_id, user_id):
        assert "s.user_id = $3" in sql and "q.user_id IS NULL" in sql
        row = self.questions.get(question_id)
        asked = "session_question_sets" not in sql or question_id in self.question_set
        if session_id != SESSION or user_id != OWNER or row is None or row["user_id"] is not None or not asked:
            return None
        return {**row, "language": self.language, "custom_questions": self.custom_questions}


def client_for(db, user_id=OWNER):
    app = FastAPI()
    app.include_router(router, prefix="/api/sessions")
    app.dependency_overrides[get_db] = lambda: db
    if user_id:
        app.dependency_overrides[get_current_user] = lambda: UserOut(
            id=user_id, email="candidate@example.com", created_at=datetime(2026, 5, 5, tzinfo=timezone.utc),
            full_name="Candidate", is_admin=False,
        )
    return TestClient(app)


def url(question_id=90, session_id=SESSION):
    return f"/api/sessions/{session_id}/questions/{question_id}/audio"


def test_route_needs_a_signed_in_user(audio_dir, spoken):
    build_clip(clip_for_question(question(), "vi"))
    assert client_for(FakeDb(), user_id=None).get(url()).status_code == 401


def test_route_is_404_when_the_clip_is_missing_and_generates_nothing(audio_dir, spoken):
    assert client_for(FakeDb()).get(url()).status_code == 404
    assert spoken == []


def test_route_serves_the_clip_cached_by_hash(audio_dir, spoken):
    clip = clip_for_question(question(), "vi")
    build_clip(clip)
    client = client_for(FakeDb())

    first = client.get(url(), follow_redirects=False)
    assert first.status_code == 307
    assert first.headers["location"] == f"?v={clip.path.stem}"
    assert first.headers["cache-control"] == "private, no-store"

    response = client.get(url())
    assert response.status_code == 200
    assert response.content == clip.path.read_bytes()
    assert response.headers["content-type"] == "audio/mpeg"
    assert response.headers["cache-control"] == "private, max-age=31536000, immutable"

    part = client.get(url(), headers={"Range": "bytes=0-9"})
    assert part.status_code == 206
    assert part.content == clip.path.read_bytes()[:10]


def test_route_follows_an_edited_question(audio_dir, spoken):
    db = FakeDb()
    old = clip_for_question(question(), "vi")
    build_clip(old)
    db.questions[90]["text_vi"] = "Câu hỏi đã sửa?"
    client = client_for(db)
    assert client.get(f"{url()}?v={old.path.stem}").status_code == 404
    new = clip_for_question(db.questions[90], "vi")
    build_clip(new)
    stale_link = client.get(f"{url()}?v={old.path.stem}", follow_redirects=False)
    assert stale_link.headers["location"] == f"?v={new.path.stem}"


def test_route_speaks_the_language_of_the_session(audio_dir, spoken):
    build_clip(clip_for_question(question(), "en"))
    assert client_for(FakeDb(language="en")).get(url()).status_code == 200
    assert client_for(FakeDb(language="vi")).get(url()).status_code == 404


def test_route_refuses_what_the_user_may_not_see(audio_dir, spoken):
    build_clip(clip_for_question(question(), "vi"))
    stranger = uuid.UUID("33333333-3333-3333-3333-333333333333")
    assert client_for(FakeDb(), user_id=stranger).get(url()).status_code == 404
    assert client_for(FakeDb()).get(url(session_id=uuid.uuid4())).status_code == 404
    assert client_for(FakeDb()).get(url(91)).status_code == 404  # somebody's private question
    assert client_for(FakeDb()).get(url(92)).status_code == 404  # a bank question this session does not ask
    assert client_for(FakeDb()).get(url(2**31)).status_code == 422


@pytest.mark.parametrize("encode", [json.dumps, lambda value: value])
def test_route_never_reads_a_bank_question_for_a_cv_question_with_the_same_id(audio_dir, spoken, encode):
    build_clip(clip_for_question(question(), "vi"))
    same_id = encode([{"id": 90, "text": "About your CV"}])
    other_id = encode([{"id": 91, "text": "About your CV"}])
    assert client_for(FakeDb(custom_questions=same_id)).get(url()).status_code == 404
    assert client_for(FakeDb(custom_questions=other_id)).get(url()).status_code == 200


def test_route_is_registered_and_the_folder_is_not_public():
    from app.main import app

    assert "/api/sessions/{session_id}/questions/{question_id}/audio" in {getattr(r, "path", "") for r in app.routes}
    assert not settings.question_audio_dir.is_relative_to(settings.uploads_dir)
