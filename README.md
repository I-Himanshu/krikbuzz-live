# Krikbuzz Live

Mobile-first, real-time cricket match centre with simulated ball-by-ball feeds, over-by-over predictions, live chat with moderation, grounded AI commentary and Q&A, leaderboards, and an admin simulator dashboard.

> All match deliveries are **simulated** using real team, player, and tournament names and are clearly labelled as simulated.

## Project Structure

- `backend/` — Node 22 (ESM), Express, MongoDB/Mongoose, native `ws`, optional Redis/BullMQ, Gemini AI
- `frontend/` — React, Vite, Tailwind CSS, shadcn/ui, Redux Toolkit, TanStack Query, React Three Fiber
- `docs/` — [PRD](docs/PRD.md), [PROGRESS](docs/PROGRESS.md), [TASK_LOG](docs/TASK_LOG.md), [DECISIONS](docs/DECISIONS.md)
- `.github/` — PR template and GitHub Actions (`ci.yml`, `deploy.yml`)

## Local Setup

Copy `.env.example` to `.env` (never commit `.env`), then:

```bash
cd backend && npm install && npm test
cd frontend && npm install && npm run build
```

## GitHub Actions Secrets (Names Only)

Deploy credentials live only in GitHub Actions secrets — never in the repository:

- `RENDER_DEPLOY_HOOK_URL` — Render deploy hook for backend service
- `SMOKE_API_URL` — Base URL of deployed backend (e.g., `https://<service>.onrender.com`)
- `SMOKE_WS_URL` — Full WebSocket URL for smoke test (e.g., `wss://<service>.onrender.com/ws?matchId=demo&since=0`)
- *(Frontend deploy secrets to be added once frontend host is finalized in T00b/T24)*

## Test Logins

*(To be added in T03/T45 after seed script is built.)*

## Feature Status

Track task-by-task status in [docs/PROGRESS.md](docs/PROGRESS.md).

## AI Usage Log

*(To be updated in T45 before submission.)*
