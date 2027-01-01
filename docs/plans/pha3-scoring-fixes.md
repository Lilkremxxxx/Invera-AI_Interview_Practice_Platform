# Plan: four scoring fixes

The evaluation harness (`eval/scoring/`) showed that an answer's overall score can depend on things that have nothing
to do with the answer. Each bug below gets a failing test first, then one commit.

Main file: `BE/app/services/scoring.py`. The rubric, the prompt and the feedback text format do not change.

## 1. Question type from partial keywords

Today `"star" in "start"` makes a question behavioral. The type picks the criterion weights.

- One matcher, `_mentions(text, keywords)`: whole words or phrases, NFC, case-insensitive. `\b` is not enough: it splits
  decomposed Vietnamese at the combining marks. `-` and `_` count as spaces, because roles are stored as
  `product_manager`. A plural `s` is accepted, because the old substring match accepted it.
- Words that are clear as a category label but ambiguous inside a question ("product", "code", "strategy", "hành vi")
  match the category only. Inside a question a longer phrase is needed ("product launch", "write code").
- Words that are ambiguous everywhere are replaced ("star" by "star method", "case" by "case study").
- Forms that only worked because of substrings are listed ("debugging", "distributed").
- "scale", "distributed" and "phân tán" stay as they are. In these interviews they nearly always mean system design, and
  listing every phrase ("distributed queue", "distributed lock"...) misses the next one. The price: "normally distributed"
  and "economies of scale" stay wrong.
- `_detect_question_type` uses the same behavioral rule as `_detect_task_type`. Its other types all act alike.
- Test: a table of questions with the type a careful human would give. Questions the new code still gets wrong stay in
  the table as expected failures. The same author wrote the lists and the table, so the questions seeded by migrations
  001 and 008 are the better check of what changes.

## 2. Criterion scores outside 1 to 5

A score that is not a number from 1 to 5 makes the whole reply invalid, and the existing fallback handles it. No clamping:
a model that answers 8 or 50 is using another scale, and clamping would turn that into a perfect 5. "N/A" and a missing
criterion keep their current meaning (left out of the average), but a reply with no scored criterion at all is invalid
instead of 0.0.

## 3. Weights from the type the model echoes

`_normalize_model_response` takes the weights from `_detect_task_type`. A different echo is logged, type names only.

## 4. Silent fallback

`ScoredAnswer.source` is `"model"`, `"guard"` (empty, too short or random characters) or `"fallback"` (keyword heuristic).
One warning per fallback, with the exception class only: the messages can hold the provider's response body.

## Out of scope

Storing or showing `source` (needs a column and `sessions.py`), prompt changes, and new keywords for questions that
neither the old nor the new lists recognise.
