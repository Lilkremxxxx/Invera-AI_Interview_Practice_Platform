"""Speaks every bank question once and stores the audio. Run by hand on the server, from BE/.

    python build_question_audio.py --dry-run              # what is missing; loads no model
    python build_question_audio.py --language vi --limit 5
    python build_question_audio.py                        # the rest; safe to stop and start again
    python build_question_audio.py --prune                # list clips no question uses any more
    python build_question_audio.py --prune --yes          # delete them
"""
import argparse
import asyncio
import os
import re
import shutil
import sys
import time

import asyncpg

from app.core.config import settings
from app.services.question_audio import Clip, bank_clips, build_clip

CHARS_PER_SECOND = 14  # estimate of reading speed, used only for the printed forecast
BYTES_PER_SECOND = 6000  # 48 kbit/s
MAX_FAILURES_IN_A_ROW = 3


async def load_bank() -> list:
    conn = await asyncpg.connect(
        host=settings.pg_host,
        port=settings.pg_port,
        user=settings.pg_user,
        password=settings.pg_password,
        database=settings.pg_dbname,
    )
    try:
        return await conn.fetch("SELECT text, text_en, text_vi FROM questions WHERE user_id IS NULL ORDER BY id")
    finally:
        await conn.close()


def lower_priority() -> None:
    os.environ.setdefault("OMP_NUM_THREADS", "1")  # read by torch when an engine is first imported
    if hasattr(os, "nice"):
        os.nice(19)


def prune(clips: list[Clip], *, confirmed: bool) -> int:
    if not clips:
        raise SystemExit("The question bank is empty; refusing to treat every clip as unused.")
    used = {clip.path.name for clip in clips}
    folder = settings.question_audio_dir
    stale = [
        path
        for path in (sorted(folder.iterdir()) if folder.is_dir() else [])
        if re.fullmatch(r"[0-9a-f]{64}\.mp3", path.name) and path.name not in used
    ]
    for path in stale:
        print(path.name)
        if confirmed:
            path.unlink()
    print(f"{len(stale)} unused clips {'deleted' if confirmed else 'found; add --yes to delete them'}")
    return 0


def build(clips: list[Clip]) -> int:
    if not shutil.which("ffmpeg"):
        raise SystemExit("ffmpeg is not installed.")
    lower_priority()
    failed = in_a_row = 0
    for number, clip in enumerate(clips, start=1):
        started = time.monotonic()
        label = f"[{number}/{len(clips)}] {clip.language} {clip.text[:60]}"
        try:
            build_clip(clip)
        except Exception as exc:
            failed += 1
            in_a_row += 1
            print(f"{label}: FAILED: {exc}", file=sys.stderr, flush=True)
            if in_a_row == MAX_FAILURES_IN_A_ROW:
                print("Stopping: the engine looks broken. Run again to continue.", file=sys.stderr)
                break
        else:
            in_a_row = 0
            print(f"{label}: {clip.path.stat().st_size // 1024} KB, {time.monotonic() - started:.1f} s", flush=True)
    return 1 if failed else 0


def positive_int(value: str) -> int:
    number = int(value)
    if number < 1:
        raise argparse.ArgumentTypeError("must be at least 1")
    return number


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--limit", type=positive_int, help="make at most this many clips")
    parser.add_argument("--language", choices=("vi", "en"), help="only questions written in this language")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", help="only count what is missing")
    mode.add_argument("--prune", action="store_true", help="list clips no question uses; makes nothing")
    parser.add_argument("--yes", action="store_true", help="with --prune: delete the listed clips")
    args = parser.parse_args(argv)
    if args.yes and not args.prune:
        parser.error("--yes only goes with --prune")

    rows = asyncio.run(load_bank())
    clips = bank_clips(rows)
    if args.prune:  # always against the whole bank, whatever --language and --limit say
        return prune(clips, confirmed=args.yes)

    if args.language:
        clips = [clip for clip in clips if clip.language == args.language]
    missing = [clip for clip in clips if not clip.is_ready()]
    print(f"{len(rows)} questions, {len(clips)} clips, {len(clips) - len(missing)} ready, {len(missing)} missing")
    missing = missing[: args.limit]
    characters = sum(len(clip.text) for clip in missing)
    seconds = characters / CHARS_PER_SECOND
    print(
        f"This run: {len(missing)} clips, {characters} characters, "
        f"about {seconds / 60:.1f} min of speech and {seconds * BYTES_PER_SECOND / 1e6:.1f} MB (estimate)"
    )
    return 0 if args.dry_run else build(missing)


if __name__ == "__main__":
    sys.exit(main())
