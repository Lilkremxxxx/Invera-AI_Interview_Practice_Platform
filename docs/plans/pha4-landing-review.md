# Plan Pha 4, step 3: landing page and review page

Reference for structure and wording: `experiments/prototype/` (`#landing`, `#room`, `#review`).

## Landing page

| Section | Shows | Facts come from |
|---|---|---|
| Hero (`HeroSection`) | H1, lead, primary action, and the room: question, orb, caption, score chip, tagged as sample data | sample text written for the page |
| Three beats (`BeatsSection`, `#features`) | Prepare: roles and levels. Practise: speaking indicators. Review: a criterion with its quote in the transcript | `lib/mock-data.ts`, same roles as `BE/app/core/question_bank.py` |
| Pricing (`PricingSection`, `#pricing`) | Price, session count, depth of feedback, export, Live | `BE/app/services/plans.py`, `scoring.py::_format_feedback` |
| FAQ (`FAQSection`, `#faq`) | How scoring works, where speech and text go, what is needed, languages | `scoring.py`, `interview_stt.py`, `sessions.py` |
| Closing (`CTASection`) | Primary action again | |

- Primary action: signed out goes to `/signup`, signed in goes to `/app/new`. The navbar follows the same rule.
- Removed: `PainPointsSection`, `FeaturesSection`, `HowItWorksSection`, `DashboardDemoSection` (invented chart data),
  `TestimonialsSection` (invented people), `MascotDecoration` with its images, `public/demo.mp4`.
- Removed claims: 10,000+ users, 500+ questions, 4.9/5, 95% speech accuracy, company question packs, "encrypted and
  never shared", "thousands of job seekers".
- Budget: no entrance animation on the H1 (it would delay LCP), no `motion`, `three` or `charts` chunk on the first load.
  The orb component already loads `three` only when visible.

## Review page

`pages/SessionDetail.tsx` stays the route and only assembles `pages/session-detail/`:

| File | Job | Data |
|---|---|---|
| `use-session-review.ts` | query, polling every 3 s under the same conditions as today, retry | `GET /sessions/:id` |
| `use-session-export.ts` | PDF and DOCX download | `export-pdf`, `export-docx` |
| `review-model.ts` | answer status, page state, mean of scored answers, criteria grouped over answers | `answers[]` |
| `lib/quote.ts` | finds a quote in a transcript, same rule as `locate_quote` in `scoring.py` | `answer_text`, `feedback` |
| `ReviewHeader`, `ReviewNotice`, `ReviewSkeleton`, `ScoreSummary` | frame and states | session fields |
| `CriteriaPanel` | each criterion: level, quote, comment, link into the transcript | parsed feedback |
| `SpeakingIndicators` | pace, pauses over 3 s, filler words | `telemetry_data` |
| `AnswerTimeline`, `Transcript` | answers in order, highlighted quote | `answers[]`, `questions[]` |
| `NonVerbalPanels`, `ProgressChart` | existing camera panels; recharts becomes lazy | `telemetry_data` |
| `ReportSection` | existing AI report, or the waiting card | `evaluation_report`, `practice_plan` |

States, first match wins: loading, not found (404, 403, 422), error, empty, scoring, partial, ready.
A failed background poll keeps the data already on screen.

Facts about the data that shape the design:

- A failed answer is only marked by its text: feedback `Lỗi chấm điểm.` or `Lỗi xử lý.`, transcript `[Lỗi STT]`.
- The backend average counts failed and pending answers as 0. When there are any, the page shows the mean of the scored
  answers and says how many that is.
- Free and trial feedback has only `- Name - level` lines, with no colon; the parser does not split them today. The
  upgrade line that follows is parsed as if it were a criterion. Both are fixed in `lib/feedback.ts`; what each plan
  receives is decided by the backend and does not change.

## Not built, because the API has no data

Numeric score (n/5) and weight per criterion, timestamps in the transcript, the speech and silence bar, pause markers,
notes on single sentences, one session-level "focus on this" advice, retry scoring.

## Out of scope

Interview room, microphone demo, `components/orb/**`, backend, new dependencies, `/app/upgrade`.

## Tests

Quote lookup (case, diacritics, NFD, punctuation, hesitations, missing); parser on real feedback for each plan; state
selection; primary action; the review page in each state; jump from quote to transcript; export actions; landing page
signed in and out.
