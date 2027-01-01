# Scoring evaluation

> **Tóm tắt tiếng Việt.** Thư mục này đo điểm AI của Invera sát với điểm người chấm tới đâu. Người chấm cho 6 tiêu chí, mỗi tiêu chí từ 1 đến 5, theo `GRADING-GUIDE.md` và không xem điểm AI. Chương trình lấy điểm AI qua đúng hàm chấm của sản phẩm, rồi ra một bảng: tỉ lệ lệch không quá 1 điểm, sai lệch trung bình, tương quan hạng, kèm khoảng tin cậy 95%. Chưa có câu trả lời thật nào được chấm nên **chưa có kết quả**. Việc tiếp theo: xin phép người dùng, gom 60 câu theo `dataset/SAMPLING.md`, chấm tay, rồi chạy lệnh ở mục "Run it".

## Results

| Score | Scale | n | Within 1 point | Exact | Mean abs. error | Spearman | Weighted kappa |
|---|---|---|---|---|---|---|---|
| no data yet | | | | | | | |

Replace this table with the one the harness prints once real graded answers exist. Never paste the output of the synthetic example here.

## What is measured

The product scores six criteria from 1 to 5. Python, not the model, turns them into an overall score:

1. take the weighted average of the criteria, with weights that depend on question type and level, and multiply it by 2;
2. cap it if the model raised a critical flag: `safety_violation` 4.0, `off_target` 5.0, `fabrication` 5.5, `core_error` 6.0;
3. round to one decimal.

The overall score is shown on a 0 to 10 scale, but a model-scored answer bottoms out at 2.0 when every criterion is at least 1, as the rubric says. A reply with a criterion score that is not a number from 1 to 5, or with no criterion score at all, is unusable: the product falls back to its keyword score and the harness excludes the answer. A fraction such as 3.5, or a left-out criterion, is accepted by the product, so the harness keeps those and counts them. Answers under 15 words or made of random characters never reach the model. A guard gives them 0.0 to 2.5 and no criterion scores.

The harness calls the product's `score_answer` and reads the criterion scores as they pass through. It contains no copy of the rubric. The human overall score goes through the same product code from the human's own six scores and flags.

## Run it

From the repository root, with the backend dependencies installed (`pip install -r BE/requirements.txt`).

**Try it without a key**, on three synthetic answers:

```
python eval/scoring/run_eval.py eval/scoring/dataset/example.synthetic.jsonl --scores-from eval/scoring/dataset/example.synthetic.scores.jsonl
```

**Real run**, which calls DeepSeek once per graded answer and costs money. Set `DEEPSEEK_ENABLED=true` and `DEEPSEEK_API_KEY` in your environment, then:

```
python eval/scoring/run_eval.py eval/scoring/data/answers.csv --call-llm
```

**Rerun for free** from the cached replies, with the same command without `--call-llm`.

Each run writes `results/<timestamp>.json` and a Markdown table next to it. They hold ids and scores, no answer text.

Things to know:

- Without `--call-llm` the harness never calls the model. If a reply is not cached, it stops and names the answer.
- Importing the product's settings also reads `BE/.env` if that file exists, so a key stored there counts as set.
- The cache key covers the whole request. Changing the rubric, the prompt, the reference answer or `DEEPSEEK_MODEL` means a new call.
- In the product, a failed or unreadable model reply becomes a keyword-based score. `ScoredAnswer.source` and a warning in the log say so, but the user is not told. The harness excludes those answers and prints how many there were. A failed call is retried on the next `--call-llm` run. An unreadable reply stays cached, because retrying until it works would hide the problem; delete its file in `cache/` if you do want a retry.

## Prepare the data

1. Collect answers following [`dataset/SAMPLING.md`](dataset/SAMPLING.md) into a copy of `dataset/template.csv`, saved as `eval/scoring/data/answers.csv`. Git ignores that folder. Save as "CSV UTF-8" from Excel. JSONL with the same field names works too; [`dataset/schema.json`](dataset/schema.json) describes the fields.
2. Run the harness on it to validate the rows and see the coverage.
3. Have a person grade it following [`GRADING-GUIDE.md`](GRADING-GUIDE.md). Scores go into the `g1_*` columns.
4. If you can, have a second person grade all or at least 20 of the same answers. Give them a copy without the `g1_*` scores, then copy their `g2_*` columns back, matching rows by `id`.

### Taking real answers out of the product (manual, owner only)

Nothing here connects to the database. The app's own PDF and DOCX export (Pro and Premium accounts, one account at a time) holds the question, category, difficulty, level, role and answer. It does not hold the reference answer, which an admin can read in the question bank. Copy the fields by hand into the template.

Conditions, all required:

- **Ask first.** Get clear consent from each person for this purpose: their answers will be read by human graders and sent to DeepSeek again. The app's privacy page does not mention human grading, and its FAQ says sessions are never shared with third parties, so accepting the terms at sign-up is not enough. Keep the record of consent outside this repository.
- **Remove the score and feedback.** The export prints the AI score and feedback next to each answer. Graders must never receive the export itself.
- **Remove identities.** Delete names, emails, phone numbers, addresses, links, and school or employer names that point to a person. Use ids like `a01`, never an account or session id. Replace a name with a neutral word rather than cutting the sentence.
- **Never commit real answers.** Keep them in `data/`. The `cache/` folder is just as sensitive, because model replies quote the answers.
- **Delete** the exports, `data/` and `cache/` when the evaluation is done, and remove a person's answers if they ask.

Volunteers who answer questions for this evaluation are simpler than existing users: consent comes first and there is nothing to export.

## Read the table

| Column | Meaning |
|---|---|
| Within 1 point | Share of answers where AI and human differ by at most 1 point on that row's scale |
| Exact | Share with the same score. Expect it to be near zero for the overall score, which has decimals |
| Mean abs. error | Average size of the difference, in points |
| Spearman | Do AI and human rank the answers in the same order? 1 is the same order, 0 is unrelated |
| Weighted kappa | Agreement beyond chance, with large misses weighted more. 1 is perfect, 0 is chance level |
| [a, b] | 95% interval: how much the figure could move with a different sample of answers |
| n/a | Cannot be computed, for example a correlation when every score is the same |

- **The headline is "Within 1 point" on the Overall row.** The project plan cites a published student project with 72% within 1 point on a 0 to 10 scale, and only this row is on that scale. That source was not re-checked here, and its questions, graders and rubric differ, so treat 72% as a reference point, not a pass mark.
- **Do not compare the criterion rows with 72%.** One point on a 1 to 5 scale is a quarter of the range, so a high share within 1 is easy to reach, even by always answering 3. Read Exact and Weighted kappa there.
- **High Spearman with low kappa** means the AI ranks answers well but is consistently too strict or too lenient, or uses a narrower range.
- **Grader 1 against grader 2** shows how far two people agree. The AI cannot be expected to do much better than that. Without a second grader, a low figure could be the AI or the grader, and the table cannot tell which.
- **Check the counts above the table.** Many excluded answers means users often get the keyword-based score instead of the AI's.

Weighted kappa is computed without rounding. On whole scores it equals the usual quadratic-weighted kappa. On the overall score it equals Lin's concordance correlation.

## Limits

- **One or two graders are not the truth.** The table measures closeness to these graders.
- **Overall scores share a formula.** Both sides use the product's weights, so the table does not test whether the weights themselves are right.
- **The model may see another question type.** The product weighs by the type it detects itself. The result file also records the type the model echoes back (`model_task_type`), so a mismatch is visible.
- **One reply per answer.** The model is not fully repeatable. This run does not measure how much a score changes on a second try.
- **No résumé and no webcam data.** In the product, an uploaded résumé and webcam measurements can also influence the model. They are left out for privacy and because a grader cannot see them.
- **Guard rows can miss by design.** A human's lowest possible overall is 2.0 and the guard goes down to 0.0, so those answers sit on their own line.
- **Averaging two graders** smooths out their noise, which makes the AI look slightly closer than it is to either one. It also makes an exact match impossible on a criterion where they differ by 1 or 3, so Exact drops.
- **A criterion the answer never touches gets a 1.** That is this guide's reading of "No evidence" in the product's scale, not a rule the product states. It will weigh most on the Feasibility & Risk row, where definition questions rarely mention risk.
- **An interval of [100%, 100%] is not certainty.** Resampling cannot show a miss that is not in the sample. With 60 out of 60, the true share could still be about 95%.
- **Small groups say little.** The plan gives 10 answers per question type.

## Files

| File | Purpose |
|---|---|
| `run_eval.py` | Loads and validates data, gets AI scores through the product, writes the report |
| `agreement.py` | The statistics, standard library only |
| `GRADING-GUIDE.md` | Instructions for graders, in Vietnamese |
| `dataset/schema.json`, `dataset/template.csv` | Generated from `run_eval.py`; refresh with `--write-schema` |
| `dataset/SAMPLING.md` | Which answers to collect |
| `dataset/example.synthetic*.jsonl` | Three invented rows and their invented scores, for tests only |

Tests: `python -m pytest tests/backend -q -k scoring_eval`. One of them fails if the rubric in `scoring.py` changes and the grading guide does not.
