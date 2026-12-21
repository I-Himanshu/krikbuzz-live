# Krikbuzz Live — Task Log

Running log of completed tasks for the code walkthrough.

## T00 — GitHub setup, CI workflow, branch protection (2026-12-21)
- **Branch:** `main` (bootstrap commit only), then `develop` created and set as default.
- **What we did:** Created public repo `I-Himanshu/krikbuzz-live`, added repo layout (`backend/`, `frontend/`, `docs/`, `.github/`), `.gitignore`, `.env.example`, `README.md`, PR template, single-job `ci.yml` (install, ESLint, Prettier check, backend tests, frontend build, gitleaks), placeholder `deploy.yml` (`T00b`), seeded `docs/PROGRESS.md` and `docs/DECISIONS.md` (C1–C27 + P1–P9), enabled branch protection on `main` and `develop` (PR required, `ci` required + up-to-date, no force push, no deletion, no required approvals), and enabled auto-delete of merged branches.
- **Why:** Establish automated quality gates, secret scanning, and protected history before any feature code is written.
- **Files changed:** `.gitignore`, `.env.example`, `README.md`, `.github/pull_request_template.md`, `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `docs/PROGRESS.md`, `docs/DECISIONS.md`, `docs/TASK_LOG.md`, minimal `backend/` and `frontend/` bootstrap packages.
- **Tests added:** Minimal backend health/smoke unit test so `ci` verifies the test runner end-to-end.
- **Walkthrough notes:** Only the initial bootstrap commit goes directly to `main`. Every subsequent task runs on a branch from `develop`, opens a PR, waits for the `ci` check, and merges with a merge commit (`--merge`) so individual commits remain visible across the days. `deploy.yml` triggers via `workflow_run` only after `CI` succeeds on a push to `main`.
