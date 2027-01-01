"""Runs a clip folder through server-side recognisers on the CPU and writes the same JSON shape as the browser page.

    python server/measure_server_stt.py clips --candidates whisper-medium zipformer-vi phowhisper-small \
        --label "minipc, i3-7100T, 11 GB" --out results/server-minipc.json
"""
from __future__ import annotations

import argparse
import json
import multiprocessing
import os
import platform
import shutil
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import psutil

LAB = Path(__file__).resolve().parents[1]
MODELS = LAB / "models"
SAMPLE_RATE = 16000


def whisper_decoder(model: str, threads: int):
    from faster_whisper import WhisperModel

    recognizer = WhisperModel(model, device="cpu", compute_type="int8", cpu_threads=threads)

    def decode(pcm, lang: str) -> str:
        segments, _ = recognizer.transcribe(
            pcm, language="en" if lang == "en" else "vi", beam_size=5, condition_on_previous_text=False, vad_filter=False
        )
        return " ".join(segment.text.strip() for segment in segments)  # the generator does the work here

    return decode


def zipformer_decoder(model: str, threads: int):
    import sherpa_onnx

    recognizer = sherpa_onnx.OfflineRecognizer.from_transducer(
        encoder=f"{model}/encoder-epoch-12-avg-8.int8.onnx",
        decoder=f"{model}/decoder-epoch-12-avg-8.onnx",
        joiner=f"{model}/joiner-epoch-12-avg-8.int8.onnx",
        tokens=f"{model}/tokens.txt",
        num_threads=threads,
        provider="cpu",
    )

    def decode(pcm, lang: str) -> str:
        stream = recognizer.create_stream()
        stream.accept_waveform(SAMPLE_RATE, pcm)
        recognizer.decode_stream(stream)
        return stream.result.text.strip()

    return decode


# name: (loader, model, description). "medium" is fetched by faster-whisper from the Systran organisation.
CANDIDATES = {
    "whisper-medium": (whisper_decoder, "medium", "Systran/faster-whisper-medium (int8)"),
    "zipformer-vi": (zipformer_decoder, str(MODELS / "zipformer-vi-int8-2025-04-20"), "sherpa-onnx-zipformer-vi-int8-2025-04-20"),
    "phowhisper-small": (whisper_decoder, str(MODELS / "phowhisper-small-ct2-int8"), "vinai/PhoWhisper-small (CTranslate2 int8)"),
}


def peak_memory_bytes() -> int:
    if sys.platform == "win32":
        return psutil.Process().memory_info().peak_wset
    import resource

    return resource.getrusage(resource.RUSAGE_SELF).ru_maxrss * 1024


def measure(name: str, folder: Path, clips: list[dict], threads: int, queue) -> None:
    """Runs in its own process, so the peak memory belongs to this candidate alone."""
    loader, model, description = CANDIDATES[name]
    run = {"candidate": name, "model": description, "variant": "server", "ok": False, "error": None,
           "threads": {"requested": threads}, "clips": []}
    try:
        from faster_whisper import decode_audio

        if Path(model).is_absolute() and not Path(model).is_dir():
            raise FileNotFoundError(f"models/{Path(model).name} is missing. See the server section of README.md.")
        started = time.perf_counter()
        decode = loader(model, threads)
        run["loadMs"] = (time.perf_counter() - started) * 1000
        audio = [decode_audio(str(folder / clip["file"]), sampling_rate=SAMPLE_RATE) for clip in clips]

        started = time.perf_counter()
        decode(audio[0], clips[0]["lang"])
        run["warmupMs"] = (time.perf_counter() - started) * 1000

        for clip, pcm in zip(clips, audio):
            entry = {"id": clip["id"], "lang": clip["lang"], "reference": clip["reference"],
                     "durationMs": len(pcm) / SAMPLE_RATE * 1000, "transcript": None, "processingMs": None,
                     "rtf": None, "endToFinalMs": None, "error": None}
            run["clips"].append(entry)
            try:
                started = time.perf_counter()
                entry["transcript"] = decode(pcm, clip["lang"])
                elapsed = (time.perf_counter() - started) * 1000
                entry.update(processingMs=elapsed, rtf=elapsed / entry["durationMs"], endToFinalMs=elapsed)
            except Exception as error:  # one bad clip must not lose the others
                entry["error"] = f"{type(error).__name__}: {error}"
            print(f"  {name}: {clip['id']}", flush=True)
        run["ok"] = all(entry["error"] is None for entry in run["clips"])
        run["peakMemory"] = {"processBytes": peak_memory_bytes()}
    except Exception as error:
        run["error"] = f"{type(error).__name__}: {error}"
    queue.put(run)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("clips", type=Path, help="folder that holds manifest.json and the audio files")
    parser.add_argument("--candidates", nargs="+", choices=CANDIDATES, default=list(CANDIDATES))
    parser.add_argument("--label", required=True, help="machine name, CPU and RAM")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--threads", type=int, default=min(4, os.cpu_count() or 1), help="default: 4, like whisper.cpp")
    args = parser.parse_args()

    manifest = json.loads((args.clips / "manifest.json").read_text(encoding="utf-8"))
    results = {
        "schema": 1, "kind": "server", "note": manifest.get("note", ""),
        "startedAt": datetime.now(timezone.utc).isoformat(),
        "machine": {"label": args.label, "userAgent": None, "platform": platform.platform(), "processor": platform.processor(),
                    "hardwareConcurrency": os.cpu_count(), "deviceMemory": round(psutil.virtual_memory().total / 2**30, 1)},
        "clipSet": manifest["set"], "runs": [],
    }
    args.out.parent.mkdir(parents=True, exist_ok=True)
    context = multiprocessing.get_context("spawn")
    for name in args.candidates:
        print(name, flush=True)
        queue = context.Queue()
        process = context.Process(target=measure, args=(name, args.clips, manifest["clips"], args.threads, queue))
        process.start()
        run = None
        while run is None:
            try:
                run = queue.get(timeout=5)
            except Exception:
                if not process.is_alive() and queue.empty():
                    run = {"candidate": name, "model": CANDIDATES[name][2], "variant": "server", "ok": False, "clips": [],
                           "error": f"The process died with exit code {process.exitcode} (out of memory?)"}
        process.join()
        if run["error"]:
            print(f"  failed: {run['error']}", flush=True)
        results["runs"].append(run)
        args.out.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")

    score = ["node", str(LAB / "lib/score.mjs"), str(args.out)]
    if shutil.which("node"):
        subprocess.run(score, check=True)
    else:
        print(f"Node.js is missing, so WER and CER are not filled in yet. On a machine with Node run: {' '.join(score)}")


if __name__ == "__main__":
    main()
