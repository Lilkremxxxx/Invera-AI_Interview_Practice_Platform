# Plan 3.9: verified evidence quotes

Every criterion shown to the user carries a quote that Python has found in the candidate's answer, or no quote.

## Today

- The model returns the excerpt in `criteria[].quote`. `evidence` is the model's comment on it, not a quote.
- `_fill_missing_criterion_quotes` replaces a quote that is not in the answer with an arbitrary sentence of the
  answer, so the user sees a real sentence that the model never used to justify the score.
- `score_answer` returns `(score, feedback)`; only the feedback text is stored and parsed by the frontend.

## Files

- `BE/app/services/scoring.py`: the matcher, the verification step, the structured return.
- `tests/backend/test_scoring_evidence_quotes.py`: new tests.

## Signatures

```python
def locate_quote(quote: str, transcript: str, excluded_sources: Iterable[str] = ()) -> tuple[int, int] | None
def _verify_criterion_quotes(result: dict, request: ScoringRequest) -> dict
class ScoredAnswer(tuple)   # still unpacks as (score, feedback); adds .criteria
```

Each criterion gets `quote` (the candidate's own words, sliced from the transcript, or `""`), `quote_verified`,
`quote_start` and `quote_end` (or `None`). `score_answer` returns a `ScoredAnswer`, so existing callers do not change
and a later review page can read `.criteria`. Free and trial plans get only `name` and `assessment` there, the same
detail as in their feedback text.

Offsets are Python string indices, end exclusive, into `sanitize_user_text(answer_text)`, which is the text the
`answers` table stores.

## Matching rule

1. Split quote and transcript into words; each word is compared case-folded and in Unicode NFC. Punctuation and
   whitespace are ignored. `+`, `#` and `%` stay attached to a word, so `C`, `C++` and `C#` are different,
   and `.` or `,` between digits stays in the number, so `500` is not found inside `500.000`. Known limit: a hyphenated
   word can be quoted in part (`blocking IO` from `non-blocking IO`), because speech text writes hyphens inconsistently.
2. The quote's words must appear in the transcript as one unbroken run, in the same order.
3. One tolerance: hesitation sounds (`um`, `uh`, `ừm`, `ờ`, `à`...) are skipped on both sides, because models clean them
   out when copying speech. The list holds only sounds without meaning. `là`, `thì`, `like` are words and must match.
   There is no similarity score: one changed word, number or diacritic can reverse the meaning.
4. At least 3 words, not counting hesitations. Vietnamese words here are syllables, so 2 would admit one word.
5. A quote wholly contained in the question, the reference answer or the rubric is rejected even when the candidate
   also said it: repeating the question is not evidence.

With the transcript `Em dùng, ừm, Redis cache để giảm 40% latency.`

| Quote | Result |
|---|---|
| `em dùng Redis cache` | accepted (case, punctuation, hesitation) |
| `giảm 40% latency` | accepted |
| `em dùng Redis để giảm latency` | rejected: words left out |
| `giảm 50% latency` | rejected: different number |
| `Redis` | rejected: too short |

## Model and heuristic paths

- Model: a quote that fails is dropped, never replaced. The number dropped is logged, without text.
- Heuristic fallback: still takes its excerpts from the answer, then goes through the same check.
- The score never changes in this step.

## Out of scope

- Storing the offsets (needs a column and `sessions.py`) and any frontend change.
- A score penalty for a criterion without a quote.
- Prompt changes, and checking words quoted inside the model's `evidence`, `summary` or `strengths` text.
