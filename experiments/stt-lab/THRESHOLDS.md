# Pha 2A: pass thresholds and metric definitions

Written and committed before any clip was transcribed or timed. If a rule below has to change after
measuring, change it in its own commit, say why, and rescore every result file (`node lib/score.mjs`).

The numbers come from the plan ("Ngưỡng và kết quả của 2A"). The plan calls them proposals, so the
project owner can still change them, but before the benchmark run, not after.

## 1. Thresholds

Judged on the owner's own clips (`clips/`), on a **mid** machine (section 5), per browser candidate
and per threading variant.

| # | Measure | Pass |
|---|---|---|
| T1 | Real-time factor, Vietnamese clips pooled | below 0.5 |
| T2 | End of speech to final text | at most 1.5 s on at least 9 of the 10 Vietnamese clips |
| T3 | WER on the 10 Vietnamese clips | at most 3.0 percentage points above Whisper `medium` on the same clips |
| T4 | Mixed-language clips | recorded only, no pass or fail |
| - | English clips | recorded only |

- "3 points" is absolute: 12% against a baseline of 9% is exactly 3.0 and passes.
- If several mid machines are tested, the worst one decides T1 and T2.
- A candidate passes only if T1, T2 and T3 all hold for the same variant. A variant that does not load
  fails; it is reported with its error text, not left out.
- Ten clips of about 30 words make one wrong word worth about 0.3 points. Treat a T3 result between 2
  and 4 points as "too close to call, record more clips".
- The plan gives no number for T2's "how many clips"; 9 of 10 is fixed here.

## 2. Timing definitions

- **Shared end of speech.** One Silero VAD pass in the page (v5 model, 512-sample frames at 16 kHz, speech
  starts at probability 0.5, ends below 0.35, 500 ms of silence closes a segment, segments under 250 ms
  are dropped, segments are cut at 20 s) gives the same segments to every candidate.
  *End of speech* is the end of the last segment: the first frame of the closing silence.
- **The 500 ms hangover counts** in T2. The user waits through it, so at most 1.0 s is left for decoding.
- **Streaming candidates** receive the clip in 100 ms chunks. **Whole-segment candidates** decode each
  VAD segment (with 200 ms of padding on both sides) when it closes.
- **Arrival clock.** A file clip is not played in real time. Each chunk or segment gets the time at which a
  microphone would have delivered it, and the measured processing time is added:
  `clock = max(clock, arrival) + measured cost`. So a candidate that falls behind accumulates the delay, as
  it would live. `endToFinalMs = clock at final text - end of speech`. Costs are measured with
  `performance.now()`; only the waiting is skipped. Microphone mode uses the real clock instead.
- **RTF** = all processing time for the clip / clip duration (silence included). VAD time is reported on
  its own (`vadMs`) and is in neither RTF nor T2.
- **Warm-up.** Each candidate processes one second of silence plus the first clip once, untimed, before
  the timed run. The warm-up time is reported as `warmupMs`.
- **Load time** is measured from worker start to ready with files served from localhost, so it contains no
  network time. Download size is reported in bytes, so the time on a real connection can be derived.
- **Server candidates** decode the whole clip in one call, as production does. Their `endToFinalMs` is the
  decode time and excludes upload, queueing and, for Whisper, the per-answer model load that production pays
  (reported separately as `loadMs`).

## 3. WER and CER

WER = (substitutions + deletions + insertions) / reference words, by minimum edit distance over
space-separated tokens. Vietnamese tokens are syllables, as is usual for Vietnamese WER.
CER is the same over characters, single spaces included. Both can exceed 100%.

A group score is **pooled**: total errors / total reference length over the group, not a mean of clip scores.
A clip a candidate could not transcribe counts as an empty transcript (100% WER).

One implementation scores everything: `lib/wer.mjs`. The Python script calls it, so browser and server
numbers cannot drift apart.

## 4. Text normalisation

Applied to reference and transcript alike, in this order. Language is the clip's `lang`.

1. Unicode NFC.
2. Lowercase.
3. Numbers written in digits become words, because Whisper writes digits and the others write words.
   - Vietnamese rules for `vi` and `mixed`, English rules for `en`.
   - Integers up to 999,999,999: `105` is `một trăm linh năm`; `21` is `twenty one`.
   - Thousands groups are joined (`1.000` in Vietnamese, `1,000` in English).
   - Decimals are read digit by digit: `1,5` is `một phẩy năm`, `3.5` is `ba chấm năm` or `three point five`.
   - `%` is `phần trăm` or `percent`. Leading zeros or longer numbers are read digit by digit.
   - Digits glued to letters (`h264`, `19h`) are left alone.
4. Apostrophes are deleted (`don't` is `dont`). Every other punctuation mark or symbol becomes a space.
   Combining marks are never removed, so diacritics always count.
5. Spelling variants that are the same word:
   - old and new tone placement (`hoà`/`hòa`, `khoẻ`/`khỏe`, `thuỷ`/`thủy`);
   - `ngàn` is `nghìn`, `trăm lẻ` is `trăm linh`, `mươi tư` is `mươi bốn`;
   - English `hundred and` is `hundred`.
6. Pure hesitation sounds are dropped: `ờ`, `ờm`, `ừm`, `uh`, `uhm`, `um`, `hmm`. (`à` and `ừ` are words and stay.)
7. Whitespace is collapsed and trimmed.

Known limits, accepted: years read the short way (`hai không hai bốn`, `twenty twenty four`) do not match
the digit expansion, so references should use the full reading; `i`/`y` variants (`kỹ`/`kĩ`) count as errors;
English words that a model writes phonetically in Vietnamese count as errors, which is what T4 is meant to show.

## 5. Machine classes

The plan describes tiers partly by RTF. That would be circular for a test of RTF, so here the class comes from
hardware only.

| Class | Logical threads (`hardwareConcurrency`) | And |
|---|---|---|
| weak | fewer than 4 | or `deviceMemory` of 4 or less, whatever the thread count |
| mid | 4 to 8 | `deviceMemory` of 8 or more, or not exposed |
| strong | more than 8 | same |

Phones are labelled `phone` and judged on their own. The tester types the real machine name, CPU and RAM in the
label field, because browsers round or hide these values. Run on mains power with other apps closed.

## 6. Baseline

T3 compares with Whisper `medium`. Production runs whisper.cpp with `ggml-medium.bin`, beam 5 and the
session language, not faster-whisper. This kit uses faster-whisper `medium`, int8 on CPU, beam 5, as the stand-in:
the same weights in another runtime. Language is `vi` for `vi` and `mixed` clips and `en` for `en` clips, no
previous-text conditioning, no VAD filter. Production's hallucination filter and LLM cleanup are not applied.

## 7. What counts as a result

Only the owner's 30 clips on named machines. Runs on public clips are smoke runs: they show that the kit works,
live in `results/smoke/`, carry that label inside the JSON, and decide nothing.
