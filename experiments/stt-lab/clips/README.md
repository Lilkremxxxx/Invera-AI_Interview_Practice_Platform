# The clip set (to be recorded by the project owner)

This folder is empty on purpose. The benchmark needs 30 real recordings. No text-to-speech, and nothing taken
from the internet: public clips are only for smoke runs (`clips/public/`, fetched by script).

Use your own voice, or the voice of someone who has agreed to be recorded for this. Audio files are ignored by
git (`*.wav` and friends), so a voice never lands in the repository. The manifest is not ignored: keep names,
phone numbers and employers out of what you say.

## What to record

| Files | Language | `lang` | Content |
|---|---|---|---|
| `vi-01` to `vi-10` | Vietnamese | `vi` | answers to interview questions, no English words |
| `en-01` to `en-10` | English | `en` | answers to interview questions |
| `mixed-01` to `mixed-10` | Vietnamese with English terms | `mixed` | how you really talk about work: "em deploy backend lên AWS" |

- 10 to 30 seconds each, about 30 words or more. Two or three per group may run to 60 seconds.
- Answer freely from notes. Reading aloud is easier to recognise and would flatter every candidate.
- Vary it: at least two speakers if possible (north and south), a laptop microphone and a headset, and two
  clips per group with normal background noise.
- Leave about half a second of silence before you start and after you stop.
- Mention some numbers, years, percentages and job terms, because real answers have them.

## Format

Mono WAV, 16-bit PCM, 16 kHz. To convert a phone or browser recording:

```bash
ffmpeg -i input.m4a -ar 16000 -ac 1 -c:a pcm_s16le clips/vi-01.wav
```

Name files `<lang>-<two digits>.wav`, lowercase, no spaces or accents.

## Reference transcripts

Write what was **said**, not what was meant:

- Keep repeated words and false starts. `ờ`, `ừm`, `um`, `uh` may be written or left out; scoring ignores them.
- English terms in their normal English spelling (`backend`, not `bách en`).
- Numbers in digits or in words, both work, but read them out in full when recording: for 2024 say
  "hai nghìn không trăm hai mươi tư", not "hai không hai tư". See `THRESHOLDS.md`, section 4.
- Capitals and punctuation do not matter.
- Write the transcripts before running any recogniser, and have a second person check them if you can.

## `manifest.json`

```json
{
  "set": "owner-v1",
  "note": "",
  "clips": [
    { "id": "vi-01", "file": "vi-01.wav", "lang": "vi", "reference": "..." },
    { "id": "mixed-01", "file": "mixed-01.wav", "lang": "mixed", "reference": "..." }
  ]
}
```

| Field | Required | Meaning |
|---|---|---|
| `set` | yes | name of the set; change it whenever a clip or reference changes |
| `note` | no | copied into every result file; leave it empty for the real benchmark |
| `clips[].id` | yes | unique, same as the file name without extension |
| `clips[].file` | yes | file name, in the same folder as the manifest |
| `clips[].lang` | yes | `vi`, `en` or `mixed`; decides the score group, the number rules and the language given to Whisper |
| `clips[].reference` | yes | the transcript; must not be empty |
| anything else | no | ignored by the scripts, e.g. `speaker`, `microphone` |
