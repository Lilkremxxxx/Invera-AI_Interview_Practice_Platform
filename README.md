<div align="center">

# Invera — AI Interview Practice Platform

**Practice real interviews with an AI interviewer: speak your answers, get scored, and track your progress.**

**Live:** [invera.pp.ua](https://invera.pp.ua)

[![CI](https://github.com/Lilkremxxxx/Invera-AI_Interview_Practice_Platform/actions/workflows/ci.yml/badge.svg)](https://github.com/Lilkremxxxx/Invera-AI_Interview_Practice_Platform/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React_18-TypeScript-3178C6?logo=react&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-asyncpg-009688?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![PayOS](https://img.shields.io/badge/Payments-PayOS-0055A4)

<img src="docs/screenshots/landing.png" alt="Invera landing page" width="820" />

</div>

## What it does

- **Interview sessions** by role, level and language (Vietnamese / English), with a time limit per question.
- **Interview room** for camera or microphone: questions can be read aloud, answers are transcribed on our own server (whisper.cpp), and webcam signals (eye contact, posture, blinking, tension) are computed in the browser with MediaPipe. Only the audio and the numbers are uploaded, never the video.
- **AI scoring and feedback** on every answer with DeepSeek, with quotes that are checked against what the candidate really said, a session report and suggested follow-up questions to practise. A score says so when it is provisional, and an answer that could not be scored is left out of the average.
- **CV-based questions**: upload a resume and get questions generated from it.
- **Dashboard** with score and telemetry trends over time.
- **Accounts**: email/password with email verification, Google sign-in, password reset.
- **Billing**: subscription plans and extra session packs through PayOS, with redeem codes.
- **Admin portal**: users, sessions, question bank (with AI question generation), revenue, admin invites, redeem codes.

<img src="docs/screenshots/room.png" alt="Interview room: the question, a button to hear it, and the Record button" width="820" />

<img src="docs/screenshots/review.png" alt="Review page: average score, criteria with quotes from the answer, pace and filler words" width="820" />

Screenshots show sample data in the English interface with a Vietnamese interview, built from `main`. The live site may still run an earlier release.

## My role

Invera started as a team project for the EXE101 course. I was the main full-stack developer and authored most of the codebase:

- designed and built the FastAPI backend (auth, sessions, scoring pipeline, billing, admin) and the PostgreSQL schema;
- built the React frontend, including the video interview room, dashboard and admin portal;
- integrated PayOS, Google OAuth, DeepSeek, speech-to-text and MediaPipe telemetry;
- deployed and operate the production stack (systemd services behind a Cloudflare Tunnel).

The rest of the team worked on research, the question bank, documentation and testing.

## Architecture

```
Browser (React SPA) ──/api──▶ FastAPI (uvicorn) ──▶ PostgreSQL
        │                         ├── jobs table: answers waiting to be transcribed and scored
        │                         ├── DeepSeek API (scoring, question generation)
        │                         ├── whisper.cpp and TTS engines (local)
        │                         └── PayOS (checkout + signed webhook)
        └── MediaPipe (webcam telemetry runs client-side, served from our own origin)
```

An answer's life: the browser uploads the audio, the API stores it with a row in `jobs` and replies at once, a worker in the same process transcribes and scores it, and the review page updates by itself. Jobs survive a restart and are tried up to three times. One PostgreSQL table does this, so there is no Redis or separate worker to run.

- `BE/app/main.py` wires the app, CORS, routers and static frontend serving.
- `BE/migrations/*.sql` are applied at startup; applied files are tracked in a `schema_migrations` table, so each runs once.
- `FE/src/lib/api.ts` is the typed API client; `FE/src/App.tsx` holds public, candidate and admin routes.

### Security notes

- JWT auth; email-verification codes are limited to 5 attempts and login to 10 failures per 15 minutes. Wrong email and wrong password return the same error.
- Google sign-in requires a verified Google email. Linking Google to an unverified local account invalidates the old password. The token is returned in the URL fragment and removed from history.
- Payments: the PayOS webhook is HMAC-verified. Order status only moves from `pending` once, inside a transaction, so concurrent callbacks can't credit a plan twice.
- Content-Security-Policy whose only outside script host is Cloudflare's visitor counter. The camera models, the WebAssembly runtime and the font are served from our own origin, and the models are checked against pinned SHA-256 hashes at build time.
- Internal errors are logged server-side and never returned to clients. API docs are off unless `API_DOCS_ENABLED=true`.

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, React Router, TanStack Query, Recharts, MediaPipe Tasks Vision |
| Backend | FastAPI, asyncpg, Pydantic, python-jose, passlib (argon2), httpx, python-docx, reportlab, whisper.cpp |
| Data / infra | PostgreSQL, systemd, Cloudflare Tunnel |
| Tests | pytest, Vitest + Testing Library, Playwright + axe |

## Run locally

Requirements: Python 3.11+, Node 20+, PostgreSQL.

```bash
# Backend
python -m venv BE/.venv
BE/.venv/bin/pip install -r BE/requirements-dev.txt   # runtime + test packages
cp BE/.env.example BE/.env        # fill in PG_* and SECRET_KEY at minimum
cd BE && .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 9000 --reload
```

```bash
# Frontend
cd FE
npm ci
echo "VITE_API_BASE_URL=http://127.0.0.1:9000/api" > .env.development.local
npm run dev
```

Optional features turn on with their own variables in `BE/.env`: Google sign-in (`GOOGLE_*`), AI scoring (`DEEPSEEK_*`), PayOS (`PAYOS_*`) and SMTP email (`SMTP_*`). `BE/.env.example` lists them all. Spoken questions need the text-to-speech engines in `BE/requirements-speech.txt` (several GB with torch).

Health check: `GET /healthz`. Swagger UI is served at `/api/docs` when `API_DOCS_ENABLED=true`.

## Tests

```bash
BE/.venv/bin/pytest tests/backend BE/tests   # backend unit/integration tests
cd FE && npm test                            # frontend Vitest suite
cd FE && npx playwright install chromium     # once, for the next line
cd FE && npm run e2e                         # Playwright tests of the built frontend with a mocked API
cd FE && npm run test:e2e:smoke              # Playwright smoke tests (needs a running stack)
```

CI runs the first two suites and `npm run e2e`, the frontend type check and build, a dependency audit (advisory for now) and a secret scan on every push and pull request.

The end-to-end tests cover the main flow and the interview room at 390 and 1440 px. They also check axe (WCAG 2.2 A and AA), keyboard use and reduced motion, and fail on any console error, CSP violation or request to another host.

### Measured

Camera analysis runs on the main thread, so it is the part most likely to make a weak machine stutter. Chrome with CPU throttling, recording for the same time, median of 3 runs:

| CPU throttle | Before: fps / main thread busy | After: fps / main thread busy |
| --- | --- | --- |
| 1x | 79 / 67% | 106 / 28% |
| 4x | 23 / 94% | 63 / 72% |
| 6x | 8 / 99% | 50 / 88% |

One desktop, a development build and Chrome's fake camera, which shows no face. The comparison holds under these conditions; expect lower frame rates with a real face and on a real weak machine.

Not measured yet: speech recognition accuracy on real Vietnamese and mixed clips (`experiments/stt-lab/`), and how well the AI scores agree with human graders (`eval/scoring/`). Both harnesses are ready and wait for human data.

## Project structure

```
BE/
  app/api/endpoints/   auth, sessions, profile, qna, billing, admin, telemetry
  app/services/        scoring, STT/TTS, PayOS, email, reports
  migrations/          ordered SQL migrations
FE/
  src/pages/           public, candidate and admin pages
  src/components/      interview room, dashboard, landing, admin
  e2e/                 Playwright tests with a mocked API; smoke/ needs a running stack
tests/backend/         backend test suite
eval/scoring/          harness that compares AI scores with human grades
experiments/stt-lab/   speech recognition measurements in the browser and on the server
docs/                  plans, operations guide, evidence
```

Backup, release and rollback: [docs/operations.md](docs/operations.md).

## License

Copyright (c) 2026 Lilkremxxx. All rights reserved. See [LICENSE](LICENSE).
