"""Spoken questions: which clip a question needs, where it is stored, and how one clip is made."""
from __future__ import annotations

import hashlib
import os
import subprocess
import tempfile
import unicodedata
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from app.core.config import settings
from app.core.question_bank import localized_question_field
from app.services import interview_tts


@dataclass(frozen=True)
class Clip:
    text: str
    language: str
    engine: str
    voice: str
    speed: float

    @property
    def path(self) -> Path:
        parts = [self.text, self.language, self.engine, self.voice, str(self.speed)]
        digest = hashlib.sha256("\n".join(parts).encode()).hexdigest()
        return settings.question_audio_dir / f"{digest}.mp3"

    def is_ready(self) -> bool:
        return self.path.is_file() and self.path.stat().st_size > 0


def clip_for_question(row: Mapping[str, Any], language: str) -> Clip | None:
    """The clip for the text shown in a session of this language."""
    shown = localized_question_field(row, "text", language) or ""
    text = interview_tts._normalize_script(unicodedata.normalize("NFC", shown))
    if not text:
        return None

    # Columns not translated yet hold the other language, so the voice follows the text itself.
    spoken = interview_tts._detect_feedback_language(text)
    if spoken == "vi" and settings.interview_tts_engine == "vieneu":
        return Clip(text, spoken, "vieneu", settings.vieneu_tts_voice or "default", 1.0)
    if spoken == "en" and settings.interview_tts_english_engine == "kokoro":
        return Clip(text, spoken, "kokoro", settings.kokoro_tts_voice, settings.kokoro_tts_speed)
    return Clip(text, spoken, "kitten", settings.kitten_tts_voice, settings.kitten_tts_speed)


def bank_clips(rows: Iterable[Mapping[str, Any]]) -> list[Clip]:
    """Every clip the bank needs, each once, grouped by language."""
    clips = (clip_for_question(row, language) for row in rows for language in ("vi", "en"))
    return sorted(dict.fromkeys(clip for clip in clips if clip), key=lambda clip: clip.language)


def _encode_mp3(wav_path: Path, mp3_path: Path) -> None:
    subprocess.run(
        ["ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-i", str(wav_path),
         "-ac", "1", "-c:a", "libmp3lame", "-b:a", "48k", str(mp3_path)],
        check=True,
    )


def build_clip(clip: Clip) -> None:
    # Engines are called directly: interview_tts's own picker silently falls back to KittenTTS,
    # and that voice would then be stored for good under a VieNeu name.
    generate = {
        "vieneu": interview_tts._vieneu_generate_to_file,
        "kokoro": interview_tts._kokoro_generate_to_file,
        "kitten": interview_tts._kitten_generate_to_file,
    }[clip.engine]

    target = clip.path
    target.parent.mkdir(parents=True, exist_ok=True)
    # Same folder as the target, so the final rename is atomic.
    with tempfile.TemporaryDirectory(prefix=".tmp-", dir=target.parent) as tmp:
        wav_path, mp3_path = Path(tmp, "speech.wav"), Path(tmp, "speech.mp3")
        generate(clip.text, wav_path)
        if wav_path.stat().st_size < 1000:  # a WAV header with next to nothing behind it
            raise RuntimeError(f"{clip.engine} produced no audio")
        _encode_mp3(wav_path, mp3_path)
        os.replace(mp3_path, target)
