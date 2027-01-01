# Plan: show where each score came from

The API already sends `score_source`. The pages and the exports ignore it, so an answer nobody judged can look like 0/10
and a keyword estimate looks like an AI score. Each part gets a failing test first, then one commit. No migration.

## 1. Scoring prompt (`scoring.py`)

Send a copy of the telemetry without `longPausesCount` when it is 0: the room cannot measure it. The caller's dictionary
is stored later, so it stays as it is. If nothing else is left, send no telemetry.

## 2. PDF and DOCX (`session_export.py`, used by both builders)

One helper gives the text after "Score:".

- Failed (source `error`, or the stored failure texts on old rows without a source): "not scored".
- `fallback`: the score, then why it is provisional.
- Everything else prints as today. The export query already loads the source; a test pins that.

## 3. Review page (`pages/session-detail`)

- `turnStatus` also takes the source: `error` is `failed`. The text checks stay for old rows.
- `ReviewTurn.estimated` is true for a scored `fallback`. The label is its own line of text with an icon under the
  score, for answers and follow-ups, so it wraps at 390 px and does not depend on colour.
- A session where everything failed says "Not scored", not "No score yet" or "Waiting for AI grading".

## 4. Sessions without an average

An average is null only when no answer was judged. A pending answer still counts as 0, so null never means "waiting".

- Dashboard: average, progress chart and skill bars leave the session out. The list says "Not scored", and its chip says
  "Completed" instead of "Needs work" or "Waiting". The camera drill-down says "Not scored" for an `error` answer.
- `interview-progress.ts`: a missing score is null, not 0.
- Sessions, Plan, admin sessions: "Not scored" for a completed session. A session in progress keeps its dash.
- Admin average over the whole system: the query turns "no scores" into 0.0. Return null and show a dash.

## Not in this change

- How averages are computed: `fallback` still counts, and the two admin averages still skip every 0.
- The provisional label outside the review page and the exports.
