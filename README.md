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

- **Interview sessions** by role, level and language (Vietnamese / English), with a time limit and follow-up questions.
- **Video interview room**: speech-to-text (Vosk), text-to-speech for the interviewer, and webcam telemetry (eye contact, posture, blinking, tension) using MediaPipe in the browser.
- **AI scoring and feedback** on every answer with DeepSeek, plus a session report and a personal improvement plan.
- **CV-based questions**: upload a resume and get questions generated from it.
- **Dashboard** with score and telemetry trends over time.
- **Accounts**: email/password with email verification, Google sign-in, password reset.
- **Billing**: subscription plans and extra session packs through PayOS, with redeem codes.
- **Admin portal**: users, sessions, question bank (with AI question generation), revenue, admin invites, redeem codes.

<img src="docs/screenshots/login.png" alt="Invera sign-in page" width="820" />

## My role

Invera started as a team project for the EXE101 course. I was the main full-stack developer and authored most of the codebase:

- designed and built the FastAPI backend (auth, sessions, scoring pipeline, billing, admin) and the PostgreSQL schema;
- built the React frontend, including the video interview room, dashboard and admin portal;
- integrated PayOS, Google OAuth, DeepSeek, Vosk speech-to-text and MediaPipe telemetry;
- deployed and operate the production stack (systemd services behind a Cloudflare Tunnel).

The rest of the team worked on research, the question bank, documentation and testing.

## Architecture

```
Browser (React SPA) ──/api──▶ FastAPI (uvicorn) ──▶ PostgreSQL
        │                         ├── DeepSeek API (scoring, question generation)
        │                         ├── Vosk STT / TTS engines (local)
        │                         └── PayOS (checkout + signed webhook)
        └── MediaPipe (webcam telemetry runs client-side)
```

- `BE/app/main.py` wires the app, CORS, routers and static frontend serving.
- `BE/migrations/*.sql` are applied at startup; applied files are tracked in a `schema_migrations` table, so each runs once.
- `FE/src/lib/api.ts` is the typed API client; `FE/src/App.tsx` holds public, candidate and admin routes.

### Security notes

- JWT auth; email-verification codes are limited to 5 attempts and login to 10 failures per 15 minutes. Wrong email and wrong password return the same error.
- Google sign-in requires a verified Google email. Linking Google to an unverified local account invalidates the old password. The token is returned in the URL fragment and removed from history.
- Payments: the PayOS webhook is HMAC-verified. Order status only moves from `pending` once, inside a transaction, so concurrent callbacks can't credit a plan twice.
- Internal errors are logged server-side and never returned to clients. API docs are off unless `API_DOCS_ENABLED=true`.

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, React Router, TanStack Query, Recharts, MediaPipe Tasks Vision |
| Backend | FastAPI, asyncpg, Pydantic, python-jose, passlib (argon2), httpx, python-docx, reportlab, Vosk |
| Data / infra | PostgreSQL, systemd, Cloudflare Tunnel |
| Tests | pytest, Vitest + Testing Library, Playwright (smoke) |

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
```

## License

Copyright (c) 2026 Lilkremxxx. All rights reserved. See [LICENSE](LICENSE).
