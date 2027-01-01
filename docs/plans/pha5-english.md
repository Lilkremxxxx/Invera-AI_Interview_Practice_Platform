# Phase 5: finish the English and Vietnamese text

Goal: a user who picks English sees no Vietnamese on the main screens, and a test keeps it that way.
Not a migration: strings stay next to the code that shows them. Admin pages are out.

## Steps, each with a test seen failing first

1. English pass in `FE/e2e/quality.spec.ts`: every screen of the list, plus the interview room, opened in
   English. Fails on Vietnamese letters in text, `aria-label`, `placeholder`, `title`, `alt` and the page title.
   `ready` and `prepare` get their English text, so the list is not copied.
   Excluded by exact value only: the user's name, question text, answers, and feedback written by the AI.
   Then fix what it finds, and the words without diacritics found by reading the same screens.
2. Claims nobody can back: the Login panel, sign-up benefits, invented numbers on the dashboard,
   unused fake testimonials and statistics in `mock-data.ts`.
3. Review page: number a question by its place in the session, not by the order of answers.
   The pace chart has the same bug.
4. Theme: read the saved theme before the account is known, and keep guests on light without overwriting it.
5. Sessions: the "being graded" overlay becomes a status message. The grading runs in the background and the
   list updates by itself, so nothing needs to block the page.

## Decisions

- Error texts from the backend are Vietnamese only in `auth.py`. Reported, not changed here.
- Role, level and field names stay English in both languages, as on the other screens.
- The plan table on the Upgrade page is reported, not rewritten: what a plan includes is the owner's call.

## Done when

vitest, both `tsc` runs, `vite build` and the whole Playwright suite pass.
