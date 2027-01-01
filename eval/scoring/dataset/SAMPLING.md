# Sampling plan

Target: **60 graded answers**, one per cell of question type (6) x level (5) x language (2). Never below 50. For 100, add a second answer to 40 cells, spread evenly over the types.

- Question types: `theory`, `system_design`, `coding`, `business_case`, `behavioral`, `product_strategy`
- Levels: `intern`, `fresher`, `junior`, `mid`, `senior`
- Languages: `vi`, `en`, with the question, the reference answer and the answer in the same language

## The type is what the product detects, not what the question looks like

The product picks the type, and with it the criterion weights, by searching for keywords inside the category and question, and sometimes the role. It matches whole words, not meaning, so some questions land in a surprising type:

| Question | Detected type | Because |
|---|---|---|
| What are economies of scale? | system_design | it contains "scale" |
| Describe a situation where you would choose NoSQL over SQL. | behavioral | it contains "describe a situation" |
| What does a hash map do?, asked to a `product_manager` | product_strategy | the role contains "product" |

Run the harness on the collected file before anyone grades it. It makes no AI call, validates every row and prints the count per cell:

```
python eval/scoring/run_eval.py eval/scoring/data/answers.csv
```

Fill cells by that table. If a question lands in the wrong type, keep it where the product puts it: that is how users get scored.

## Rules for choosing answers

- **Do not choose by AI score.** Picking answers because the AI scored them high or low biases the result. Take them in the order they come until the cell is full.
- **Vary the people, not only the questions.** At most 5 answers per person. Answers from one person are alike, and the confidence intervals assume they are independent.
- **Get a real range of quality.** Ask people of different experience. If nearly every answer is average, the correlation will look poor even when the scoring is good.
- **At least 15 words each.** Shorter answers never reach the model; a fixed guard scores them. To check the guard too, add up to 5 short answers on top of the 60. They get their own line in the table.
- **First answers only.** Leave out follow-up questions, which the product scores with a different prompt.
- **Use the text the AI saw.** For spoken answers, take the stored transcript, not a corrected version.
- **Write down what you left out** and why, so the selection can be explained later.

## Why 60

The sample size sets how precise the headline figure is. If the true share within 1 point were 72%, the 95% margin (normal approximation) would be about:

| Answers | Margin |
|---|---|
| 50 | ±12 points |
| 60 | ±11 points |
| 100 | ±9 points |

So 60 answers can tell 72% from 50%, but not 72% from 78%. Figures per type or per language rest on 10 or 30 answers and are only hints.
