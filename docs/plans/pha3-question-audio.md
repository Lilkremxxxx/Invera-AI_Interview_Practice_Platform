# Question audio prepared ahead of time (plan item 3.3, backend half)

Bank questions are the same text for everybody, so each one is spoken once by an operator's script and served as a file.
Nothing is generated on request. Playback in the interview room is a separate change.

## What can be prepared

| Text | Prepared? | Why |
|---|---|---|
| Bank questions (`questions.user_id IS NULL`), Vietnamese and English text | yes | stored in the table, shown unchanged |
| The same questions after an edit, a seed or a first translation | after a rerun | the file name is a hash of the text, so new text has no file yet |
| CV questions (`sessions.custom_questions`) | no | written by the model for one person |
| Follow-up questions (`interview_follow_ups`) | no | written by the model for one answer |

`text_en` can still hold Vietnamese (migration 012 copies `text` into both columns until somebody opens an English
session), so the voice follows the language of the text itself, not the name of the column.

## Files

| File | Change |
|---|---|
| `BE/app/services/question_audio.py` | new: which clip a question needs, its file name, building one clip |
| `BE/build_question_audio.py` | new: the operator's script, next to `restore_user_plans.py` because `scripts/` is git-ignored |
| `BE/app/api/endpoints/question_audio.py` | new: the read-only route |
| `BE/app/main.py` | register the router |
| `BE/app/core/config.py` | `QUESTION_AUDIO_DIR`, default `private_uploads/question-audio` (git-ignored, not mounted) |
| `tests/backend/test_question_audio.py` | tests with a fake voice |

`interview_tts.py` does not change. The script calls one engine directly instead of the picker, because the picker
silently falls back from VieNeu to KittenTTS and that voice would then be stored for good under a VieNeu name.

## Route

`GET /api/sessions/{session_id}/questions/{question_id}/audio`

- Bound to a session because CV questions are numbered 90, 91, ... and collide with real bank ids: with the question id
  alone, the room could show one question and read another. If the session has a CV question with that id, the answer is 404.
- The session also says which language is on screen.
- Without the current hash in `?v=` it redirects there; with it, the file is cached for a year. An edited question gets a
  new hash, so no browser keeps the old voice.

## Format

MP3, mono, 48 kbit/s, converted by ffmpeg (already needed by `interview_stt.py`) from the WAV the engines write.
