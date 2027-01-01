# Pha 2A: findings so far (1 January 2027)

Status: the kit works. **The benchmark has not been run**: the owner's 30 clips, a mid and a weak machine, a phone and
the production server are all still missing. Nothing below decides a threshold in `THRESHOLDS.md`.

## 1. Does Moonshine run a Vietnamese model in the browser?

**Yes, on an isolated page.** Chrome 159 loaded `tiny-streaming-vi` through the official WASM build and returned correct
Vietnamese sentences, from files and from a (simulated) microphone. Without COOP/COEP it does not start.

| Question | Answer | Evidence |
|---|---|---|
| Is there a Vietnamese streaming model? | Yes: 34 million parameters, 32.3 MB, MIT | `docs/models/available-models.md` in the Moonshine repository; model card `moonshine-ai/moonshine-streaming-tiny-vi` |
| Does the npm package know it? | **No.** `@moonshine-ai/moonshine-wasm` 0.1.6 answers `unknown language "vi" or model_arch` and lists only the older `base-vi` | `sttDependencies('vi', '2')` called on the package |
| Does the GitHub release know it? | Yes. `moonshine-voice-wasm.tar.gz` of release v0.1.6 has a different, larger `moonshine.wasm` than npm under the same version number | same call, returns the file list |
| Does it work without COOP/COEP? | No. `DataCloneError: Failed to execute 'postMessage' on 'Worker': SharedArrayBuffer transfer requires self.crossOriginIsolated.` | `results/smoke/browser-plain.json` |
| Is there a single-threaded build? | Not published. The README says to compile one with Emscripten, ONNX Runtime included | Moonshine WASM README, "Cross-origin isolation" |

Points to know before building on it:

- Take the WASM from the GitHub release, not from npm, until npm catches up. This kit does.
- `base-vi` is under a non-commercial licence. Only the streaming model is MIT.
- The "single" variant here is the threaded build told that the machine has one core. It measures one-thread speed but
  still needs isolation.
- The text can depend on machine speed, because the engine decodes less often when it falls behind. In the smoke
  runs the English clips scored 105.8% or 140.6% WER with the same audio. Repeat runs on slow machines.
- The model card says the training transcripts came from a Whisper-family model. On an English clip it produced the
  well-known Whisper hallucination "Hãy subscribe cho kênh...", so the product would still need a filter for that.

## 2. The other two browser candidates

**sherpa-onnx, zipformer Vietnamese: works, isolated or not, one thread only.**

- No official browser bundle contains a Vietnamese model, and the npm package is for Node only (`NODERAWFS`). The kit
  takes the official `vad-asr` browser bundle and writes the Vietnamese model into its in-memory file system.
- The official bundle contains no thread support (no `pthread` or `SharedArrayBuffer` in its JavaScript). A
  multi-threaded variant would mean compiling it ourselves, so that row is reported as "does not exist".
- Model: `sherpa-onnx-zipformer-vi-int8-2025-04-20`, 77 MB, Apache-2.0. The newer and smaller `30M` model (34 MB) was
  **not** used: its source, `hynt/Zipformer-30M-RNNT-6000h`, is CC-BY-NC-ND, and Invera sells a paid plan.
- It writes capitals without punctuation, so the product would need a step that restores both.

**transformers.js with PhoWhisper base: works, isolated or not; the heaviest and slowest here.**

- Model: `onnx-community/PhoWhisper-base-ONNX`, q8, 186 MB. `onnx-community` is the Hugging Face organisation for
  transformers.js models. PhoWhisper **small** exists as ONNX only in personal accounts, so base is used.
- VinAI's original repositories now require a login and acceptance of their terms. Check those terms before any product use.
- Only the WASM backend was tried, not WebGPU.

## 3. Smoke run on public clips, one machine

**Not the benchmark.** 6 Vietnamese clips (176 words, read speech) and 3 English clips from FLEURS (dev split, CC-BY-4.0), on
a desktop that counts as *strong*, in headless Chrome 159. One wrong word is 0.6 points, so small WER differences mean nothing.
Moonshine's authors publish results on FLEURS, so it is familiar ground for that model.

Vietnamese clips, pinned to the eight performance cores (`results/smoke/browser-isolated.json`, `server.json`):

| Candidate | Threads used | WER | CER | RTF | End of speech to text, median / max | Wasm or process memory |
|---|---|---|---|---|---|---|
| Moonshine, multi | 3 | 9.7% | 4.6% | 0.079 | 534 / 566 ms | 167 MB |
| Moonshine, single | 1 | 9.7% | 4.6% | 0.101 | 549 / 588 ms | 139 MB |
| sherpa-onnx, multi | | | | | does not exist | |
| sherpa-onnx, single | 1 | 5.1% | 4.5% | 0.040 | 636 / 894 ms | 537 MB reserved |
| PhoWhisper base, multi | 4 | 10.2% | 6.7% | 0.400 | 2195 / 3475 ms | 695 MB |
| PhoWhisper base, single | 1 | 10.2% | 6.7% | 0.634 | 3476 / 4827 ms | 694 MB |
| Server: Whisper `medium` int8 | 4 | 10.8% | 5.4% | 0.900 | 9351 / 11480 ms | 1855 MB |
| Server: zipformer | 4 | 5.1% | 4.9% | 0.020 | 177 / 363 ms | 462 MB |
| Server: PhoWhisper small int8 | | | | | not run, see section 5 | |

The browser times include the fixed 500 ms pause that ends a segment; the server times do not and exclude the upload.

Same page pinned to the four efficiency cores (`browser-isolated-ecores.json`): RTF 0.183 / 0.232 for Moonshine multi / single,
0.098 for sherpa-onnx, 0.645 / 1.245 for PhoWhisper. Slowest sherpa-onnx clip: 1700 ms, over the 1.5 s limit.

Without isolation (`browser-plain.json`): Moonshine fails as above, sherpa-onnx is unchanged (RTF 0.039), and PhoWhisper falls back
to one thread (RTF 0.73 to 0.75).

What this run does suggest, to be confirmed on real clips:

- **English is not recognised by any of the three Vietnamese browser models** (WER 100% or more on the English clips, against 11.6% for
  Whisper `medium`). English terms inside Vietnamese answers are therefore the main risk, and no public mixed-language set was tested.
- sherpa-onnx is the only one of the three that is both fast and independent of COOP/COEP.
- PhoWhisper base missed the 1.5 s limit on every Vietnamese clip even on this strong machine.

## 4. Traps when measuring

- **Timings are unstable, so run everything twice.** Each smoke figure is a single run. Headless Chrome was several times slower in
  some unpinned runs than in others; those files were overwritten, so no figure is given. During one slow run the load sat on the
  efficiency cores, and pinning made the speed steady again, but the cause was not proven. Whisper `medium` on the server side also varied:
  an earlier run, not kept, was clearly faster than the one in `server.json`.
- Keep the browser window in front. The result file records `tabWasHidden`, but not a covered window.
- The browser JSON files came from this page, driven by a small Playwright script and a core-pinning script kept outside the repository.
- `peakMemory.wasmBytes` is the size of the WebAssembly memory. sherpa-onnx reserves 512 MB at start whether it needs it or not.
  `browserBytesAtEnd` is the browser's own figure. Chrome often does not answer within 15 s, so it is mostly `null`, and the one value for
  sherpa-onnx (39 MB) is clearly not the whole picture. For real memory, look at the browser's task manager.
- `loadMs` has no network time. Model plus runtime to download: Moonshine 46 MB, sherpa-onnx 92 MB, PhoWhisper 215 MB, before HTTP compression.

## 5. Not done, and why

- **PhoWhisper small on the server**: VinAI's weights need a Hugging Face login and acceptance of their terms, which is the owner's call.
  The conversion command in `README.md` was checked with `openai/whisper-tiny` instead.
- **whisper.cpp**: production runs whisper.cpp with `ggml-medium.bin`, not faster-whisper. The kit measures the same weights in faster-whisper.
  Speed and memory on the production server can differ from what it runs today.
- **The paid API** in the plan's server comparison, the **COOP/COEP trial of the whole app** and the **voice (TTS) trial** are other parts of 2A
  and are not in this kit.
- Firefox, Safari, Android, a visible browser window and a real microphone were not tried.

Seen in passing, not changed: when the STT language is `auto`, `interview_stt.py` passes no `-l` flag, and whisper.cpp then defaults to English.
The interview room always sends `vi` or `en`, so this only matters for other callers.

## 6. Downloads

All from the projects' own releases, npm packages or Hugging Face organisations. `fetch.mjs` prints size and SHA-256 for each.

| What | Source | Bytes |
|---|---|---|
| Moonshine WASM runtime v0.1.6 | github.com/moonshine-ai/moonshine, release asset `moonshine-voice-wasm.tar.gz` | 6,607,636 |
| Moonshine `tiny-streaming-vi`, 8 files | download.moonshine.ai, `tiny-streaming-vi/quantized_26_08_24` | 32,309,008 |
| sherpa-onnx WASM bundle v2.0.4 | github.com/k2-fsa/sherpa-onnx, `...vad-asr-whisper-tiny-en-silero-vad.tar.bz2` | 54,268,782 |
| zipformer Vietnamese int8 | github.com/k2-fsa/sherpa-onnx, `asr-models` release | 60,181,038 |
| transformers.js 4.4.0 | npm `@huggingface/transformers` | 2,630,774 |
| ONNX Runtime Web 1.31.1 | npm `onnxruntime-web` | 34,586,352 |
| PhoWhisper base ONNX q8, 7 files | huggingface.co/onnx-community/PhoWhisper-base-ONNX, pinned revision `41a94b87` | 185,753,597 |
| Silero VAD v5.1.2 | github.com/snakers4/silero-vad | 2,327,524 |
| Whisper `medium` for faster-whisper | huggingface.co/Systran/faster-whisper-medium | 1,530,571,735 |
| FLEURS dev clips, 9 files | huggingface.co/datasets/google/fleurs (archives read only up to the last clip needed) | about 6 MB kept |

Looked at and not used: the npm build of Moonshine 0.1.6, npm `sherpa-onnx` 2.0.4, the zipformer `30M` model, and `openai/whisper-tiny` (only to
check the conversion command).
