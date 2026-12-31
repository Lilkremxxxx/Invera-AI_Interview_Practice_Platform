import dataclasses
import os
import subprocess
import sys
import time
from pathlib import Path

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "BE"))

from app.services import interview_stt

HOUR = 3600


@pytest.fixture
def temp_dir(monkeypatch, tmp_path):
    settings = dataclasses.replace(interview_stt.settings, project_root=tmp_path)
    monkeypatch.setattr(interview_stt, "settings", settings)
    monkeypatch.setattr(interview_stt, "ensure_interview_stt_runtime", lambda: None)
    monkeypatch.setattr(interview_stt.subprocess, "run", _fake_run)
    settings.interview_stt_temp_dir.mkdir(parents=True)
    return settings.interview_stt_temp_dir


def _fake_run(command, **kwargs):
    if "-of" in command:
        prefix = command[command.index("-of") + 1]
        Path(f"{prefix}.txt").write_text("built payment service", encoding="utf-8")
    return subprocess.CompletedProcess(command, 0, "", "")


def _transcribe() -> str:
    return interview_stt.transcribe_audio_bytes(audio_bytes=b"stub-audio", original_filename="answer.webm")


def _make_dir(parent: Path, name: str, age_seconds: float) -> Path:
    path = parent / name
    path.mkdir()
    (path / "input.webm").write_bytes(b"stub-audio")
    _age(path, age_seconds)
    return path


def _age(path: Path, age_seconds: float) -> None:
    stamp = time.time() - age_seconds
    os.utime(path, (stamp, stamp))


def test_transcription_removes_only_entries_older_than_a_day(temp_dir):
    stale_dir = _make_dir(temp_dir, "stale", 25 * HOUR)
    recent_dir = _make_dir(temp_dir, "recent", 23 * HOUR)
    stale_file = temp_dir / "stale.webm"
    stale_file.write_bytes(b"stub-audio")
    _age(stale_file, 25 * HOUR)

    assert _transcribe() == "built payment service"

    assert not stale_dir.exists()
    assert not stale_file.exists()
    assert (recent_dir / "input.webm").exists()


def test_max_age_is_configurable(monkeypatch, temp_dir):
    monkeypatch.setattr(
        interview_stt,
        "settings",
        dataclasses.replace(interview_stt.settings, interview_stt_temp_max_age_hours=2),
    )
    old = _make_dir(temp_dir, "old", 3 * HOUR)
    recent = _make_dir(temp_dir, "recent", 1 * HOUR)

    _transcribe()

    assert not old.exists()
    assert recent.exists()


def test_a_zero_max_age_keeps_a_directory_a_running_transcription_may_use(monkeypatch, temp_dir):
    monkeypatch.setattr(
        interview_stt,
        "settings",
        dataclasses.replace(
            interview_stt.settings,
            interview_stt_temp_max_age_hours=0,
            interview_stt_timeout_seconds=180,
        ),
    )
    # ffmpeg and whisper each get the full timeout, so a live run can be this old.
    in_use = _make_dir(temp_dir, "in-use", 2 * 180)
    abandoned = _make_dir(temp_dir, "abandoned", 1 * HOUR)

    _transcribe()

    assert (in_use / "input.webm").exists()
    assert not abandoned.exists()


def test_symlinks_are_not_followed_out_of_the_temp_dir(temp_dir, tmp_path):
    outside = _make_dir(tmp_path, "outside", 48 * HOUR)
    link = temp_dir / "link"
    stale_dir = _make_dir(temp_dir, "stale", 0)
    try:
        link.symlink_to(outside, target_is_directory=True)
        (stale_dir / "nested-link").symlink_to(outside, target_is_directory=True)
        os.utime(link, (0, 0), follow_symlinks=False)
    except (OSError, NotImplementedError):
        pytest.skip("this platform cannot create or age symlinks")
    _age(stale_dir, 25 * HOUR)

    _transcribe()

    assert not link.is_symlink()
    assert not stale_dir.exists()
    assert (outside / "input.webm").exists()


def test_entries_that_vanish_during_the_sweep_do_not_fail_the_transcription(monkeypatch, temp_dir):
    for name in ("a.webm", "b.webm"):
        (temp_dir / name).write_bytes(b"stub-audio")
        _age(temp_dir / name, 25 * HOUR)
    vanished = []
    real_unlink = os.unlink

    def unlink_after_another_worker(path, *args, **kwargs):
        real_unlink(path, *args, **kwargs)
        if str(path).endswith(".webm") and Path(path).parent == temp_dir:
            vanished.append(path)
            raise FileNotFoundError(path)

    monkeypatch.setattr(os, "unlink", unlink_after_another_worker)

    assert _transcribe() == "built payment service"
    assert len(vanished) == 2
