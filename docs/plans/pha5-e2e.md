# Plan Pha 5: end-to-end tests with a mocked API

`npm run e2e` builds the app and runs `FE/e2e/*.spec.ts` in Chromium at 390x844 and 1440x900. No backend, no network.

## Files

| File | Job |
|---|---|
| `FE/e2e/playwright.config.ts` | two sizes, 3 workers, no retries, own port, never reuses a running server |
| `FE/e2e/server.mjs` | serves `dist/` like `serve_frontend` in `BE/app/main.py`, with the CSP read from that file; stops if it cannot read it |
| `FE/e2e/test.ts` | the `test` fixture: API mock, and the checks after each test (console, CSP, unmocked or outside requests) |
| `FE/e2e/fixtures.ts` | data typed by `src/lib/api.ts`, built on `src/test/review-fixtures.ts` |
| `FE/e2e/flow.spec.ts` | the main flow and the review states |
| `FE/e2e/quality.spec.ts` | each page: overflow, axe A and AA, keyboard, reduced motion; the error toast in both themes |
| `FE/e2e/room.spec.ts` | interview room, camera and microphone with fake devices: record, upload, next question, finish |
| `FE/e2e/tsconfig.json` | type check of these files, run in CI |

The older smoke tests (`e2e/smoke`, `npm run test:e2e*`) need a live stack. They stay as they are; only `testDir` in
`FE/playwright.config.ts` is narrowed so that they do not pick up the new files. CI does not run them.

## Rules

- CSP: a policy that changes shape in `main.py` must stop the server, not fall back to a default. `bypassCSP` stays off.
- Auth state lives in the mock: 401 until the login request, 401 again after sign-out.
- Start action: the `POST /sessions` answer is held back, so the room never opens. The test ends at the payload.
- Axe: white text on teal is an open design decision. Only `color-contrast` results with exactly those colours, on the
  elements named in `test.ts`, are dropped. Everything else fails.
- Keyboard: press Tab until the target has focus, with a cap. Focus return is checked on the phone menu, the only dialog
  in this flow.
- Reduced motion: no running animation, two equal screenshots in a row, and the content is visible.
- A small real problem is fixed in the source after the check has failed on it. A large one is reported.

## Also

- `new-session-config.test.tsx`: measure first, then make the slow queries cheaper.
- CI job `e2e`: Chromium only, type check, `npm run e2e`, report uploaded on failure, 10 minute limit.

## Out of scope

In the interview room: time up, ending early, follow-ups. Live room, admin, billing, dark theme (except the toast),
Firefox and Safari, real backend.
