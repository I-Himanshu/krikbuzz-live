# Krikbuzz Live — Task Log

Running log of completed tasks for the code walkthrough.

## T00 — GitHub setup, CI workflow, branch protection (2026-12-21)
- **Branch:** `main` (bootstrap commit only), then `develop` created and set as default.
- **What we did:** Created public repo `I-Himanshu/krikbuzz-live`, added repo layout (`backend/`, `frontend/`, `docs/`, `.github/`), `.gitignore`, `.env.example`, `README.md`, PR template, single-job `ci.yml` (install, ESLint, Prettier check, backend tests, frontend build, gitleaks), placeholder `deploy.yml` (`T00b`), seeded `docs/PROGRESS.md` and `docs/DECISIONS.md` (C1–C27 + P1–P9), enabled branch protection on `main` and `develop` (PR required, `ci` required + up-to-date, no force push, no deletion, no required approvals), and enabled auto-delete of merged branches.
- **Why:** Establish automated quality gates, secret scanning, and protected history before any feature code is written.
- **Files changed:** `.gitignore`, `.env.example`, `README.md`, `.github/pull_request_template.md`, `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `docs/PROGRESS.md`, `docs/DECISIONS.md`, `docs/TASK_LOG.md`, minimal `backend/` and `frontend/` bootstrap packages.
- **Tests added:** Minimal backend health/smoke unit test so `ci` verifies the test runner end-to-end.
- **Walkthrough notes:** Only the initial bootstrap commit goes directly to `main`. Every subsequent task runs on a branch from `develop`, opens a PR, waits for the `ci` check, and merges with a merge commit (`--merge`) so individual commits remain visible across the days. `deploy.yml` triggers via `workflow_run` only after `CI` succeeds on a push to `main`.

## T01 — Repo setup: folders, tooling, env validation, test helper (2026-12-21)
- **Branch:** `feat/T01-repo-setup`
- **What we did:** Created feature-based module directories for all 11 backend modules (`auth`, `matches`, `simulator`, `balls`, `realtime`, `predictions`, `leaderboards`, `chat`, `moderation`, `ai`, `admin`) and 9 frontend feature folders; installed `mongoose`, `zod`, `dotenv`, `supertest`, and `mongodb-memory-server`; added `vitest.config.js`, reusable in-memory MongoDB test helper (`tests/setup/memoryDb.js`), Zod-validated env parser (`src/config/env.js`), `ARCHITECTURE.md` skeleton, and expanded `.env.example`.
- **Why:** Establish consistent module boundaries, real MongoDB test support without external secrets, and fail-fast env validation before defining schemas in T02.
- **Files changed:** `.env.example`, `ARCHITECTURE.md`, `backend/package.json`, `backend/package-lock.json`, `backend/vitest.config.js`, `backend/src/config/env.js`, `backend/src/modules/README.md`, `backend/tests/setup/memoryDb.js`, `backend/tests/setup/memoryDb.test.js`, `backend/tests/env.test.js`, `frontend/src/features/README.md`, `.gitkeep` placeholders, `docs/PROGRESS.md`, `docs/TASK_LOG.md`, `docs/DECISIONS.md`.
- **Tests added:** 3 unit tests for `parseEnv` (valid defaults, invalid secret rejection, boolean coercion) + 1 integration smoke test for `startMemoryDb` / `stopMemoryDb`.
- **Walkthrough notes:** `parseEnv` accepts a raw env object so tests never mutate global `process.env`. `memoryDb.js` spins up an isolated MongoDB binary inside CI and local tests so unique indexes and atomic `$inc` queries are tested against real MongoDB behavior instead of mocks.

## T02 — Data models and indexes (2026-12-21)
- **Branch:** `feat/T02-data-models`
- **What we did:** Defined all 17 Mongoose models from PRD §7 across feature modules (`users`, `sessions`, `tournaments`, `teams`, `players`, `matches`, `innings`, `balls`, `commentary`, `inningsSummaries`, `predictions`, `predictionResults`, `chats`, `chatReports`, `moderationLogs`, `notifications`, `auditLogs`), added a barrel export (`src/modules/models.js`), enforced unique indexes (`balls` `(matchId, seq)`, `predictions` and `predictionResults` `(matchId, userId, innings, over)`, `commentary` `(matchId, seq, lang)`, `users.email`, `sessions.refreshTokenHash`), and updated `ARCHITECTURE.md` with the schema table.
- **Why:** Guarantees data integrity against concurrent ball writes, duplicate predictions, duplicate scoring, and refresh token collisions at the database layer.
- **Files changed:** 17 model files under `backend/src/modules/`, `backend/src/modules/models.js`, `backend/tests/models.test.js`, `ARCHITECTURE.md`, `docs/PROGRESS.md`, `docs/TASK_LOG.md`, `docs/DECISIONS.md`.
- **Tests added:** 5 integration tests in `backend/tests/models.test.js` verifying unique indexes and `User.toPublicJSON()` hiding `passwordHash` against `mongodb-memory-server`.
- **Walkthrough notes:** `match.slug` allows referencing the endless match as `demo` in URLs while keeping MongoDB ObjectIds for internal refs. `Session.expiresAt` uses a MongoDB TTL index (`expireAfterSeconds: 0`) so expired sessions auto-clean. `over` is stored 0-based to align cleanly with `x.y` cricket notation.

## T03 — Seed script: catalogue, demo match, first admin (2026-12-21)
- **Branch:** `feat/T03-seed-script`
- **What we did:** Created idempotent seed script covering all PRD formats (`T20I`, `T20`, `ODI`, `Test`, `The Hundred`) and competitions (international, domestic, IPL, WPL, BBL, PSL, The Hundred), 15 teams, real player profiles with attributes and seeded career stats, 9 catalogue matches including always-live `demo` (11-player XIs), and first admin from env vars using `bcryptjs`.
- **Why:** Provides immediate rich data for development, live demos, simulator testing, and grounded historical Ask-the-match queries while ensuring admins are never created via public signup.
- **Files changed:** `backend/package.json`, `backend/package-lock.json`, `backend/src/seed/data.js`, `backend/src/seed/seedDatabase.js`, `backend/src/seed/runSeed.js`, `backend/tests/seed.test.js`, `docs/PROGRESS.md`, `docs/TASK_LOG.md`.
- **Tests added:** 2 integration tests verifying seeded counts, all formats, `demo` playing XIs, hashed admin password, and idempotency on repeat runs.
- **Walkthrough notes:** Repeat runs upsert reference data and skip existing matches so live simulator state is never clobbered. Admin password is read exclusively from `SEED_ADMIN_PASSWORD` / function options and never hardcoded in source.

## T04 — Health endpoint, error handler, logging, Swagger (2026-12-21)
- **Branch:** `feat/T04-health-swagger`
- **What we did:** Created `createApp()` Express factory with Helmet, CORS allow-list, JSON parser, cookie parser, Pino HTTP logger (redacting auth headers/cookies/passwords), `GET /api/health` returning exact `{ status: 'ok' }`, Swagger UI at `/api/docs` (`/api/docs.json`), `AppError` + `asyncHandler`, Zod `validate()` middleware, central error handler (`AppError`, Zod, Mongoose validation/cast/11000, malformed JSON), and `src/server.js` graceful bootstrap/shutdown.
- **Why:** Centralizes cross-cutting security, logging, validation, and error formatting once so every module stays short and consistent.
- **Files changed:** `backend/package.json`, `backend/package-lock.json`, `backend/src/config/logger.js`, `backend/src/config/swagger.js`, `backend/src/utils/AppError.js`, `backend/src/middleware/errorHandler.js`, `backend/src/middleware/validate.js`, `backend/src/app.js`, `backend/src/server.js`, `backend/tests/health.test.js`, `docs/PROGRESS.md`, `docs/TASK_LOG.md`.
- **Tests added:** 4 HTTP tests in `backend/tests/health.test.js` covering health contract, OpenAPI spec, 404 JSON, and error mapping.
- **Walkthrough notes:** `createApp()` is separated from `server.js` so Supertest can spin up the Express app cleanly without binding a port. Logging drops to `silent` in test mode to keep CI output clean.

## T05 — Signup and login auth (2026-12-21)
- **Branch:** `feat/T05-auth-signup-login`
- **What we did:** Implemented `POST /api/auth/signup` and `POST /api/auth/login` returning `{ token, user }` with `bcryptjs` password hashing (cost 10), 15m JWT access token, and 7d opaque refresh token hashed (SHA-256) in `sessions` and sent as an HttpOnly cookie. Enforced `role: 'fan'` on signup and blocked restricted/banned accounts on login. Updated Swagger docs.
- **Why:** Satisfies the fixed hackathon auth contract while laying the session-family foundation for refresh rotation and reuse detection in T06.
- **Files changed:** `backend/package.json`, `backend/package-lock.json`, `backend/src/modules/auth/{token.utils,auth.validation,auth.service,auth.controller,auth.routes}.js`, `backend/src/app.js`, `backend/src/server.js`, `backend/src/config/swagger.js`, `backend/tests/auth.test.js`, `docs/PROGRESS.md`, `docs/TASK_LOG.md`.
- **Tests added:** 5 API tests in `backend/tests/auth.test.js` (signup success + ignores client `role`, duplicate email 409, invalid input 400, login success & wrong password 401, restricted user 403).
- **Walkthrough notes:** Refresh tokens are stored only as SHA-256 hashes in MongoDB so a DB leak never exposes active refresh tokens. `SameSite=None; Secure` is used in production so cross-origin frontend static hosting can send the cookie.

## T06 — Refresh rotation, reuse detection, sessions (2026-12-21)
- **Branch:** `feat/T06-refresh-sessions`
- **What we did:** Added `requireAuth` Bearer JWT middleware (reloads user status from DB so restrictions take effect immediately), `POST /api/auth/refresh` (rotation + family-wide revocation on token reuse), `POST /api/auth/logout`, `POST /api/auth/logout-all`, `GET /api/auth/sessions`, and `DELETE /api/auth/sessions/:sessionId`. Updated Swagger docs.
- **Why:** Prevents stolen refresh tokens from staying valid while giving fans transparent control over their active devices.
- **Files changed:** `backend/src/middleware/auth.js`, `backend/src/modules/auth/{auth.service,auth.controller,auth.routes}.js`, `backend/src/config/swagger.js`, `backend/tests/sessions.test.js`, `docs/PROGRESS.md`, `docs/TASK_LOG.md`.
- **Tests added:** 4 integration tests in `backend/tests/sessions.test.js` (refresh rotation + reuse detection revoking whole family, session listing without hashes + single revoke, 401 without token, logout & logout-all).
- **Walkthrough notes:** Each rotated session records `replacedByHash` and stays in the same `familyId`. If an old cookie is presented again, all active sessions sharing that `familyId` are revoked immediately and the cookie is cleared.

## T07 — Role middleware, admin promote, profile endpoints (2026-12-21)
- **Branch:** `feat/T07-roles-profile`
- **What we did:** Added `requireRole()` middleware, `GET/PATCH /api/me` profile endpoints with unique username validation (supporting all C10 fields), and admin-only `PATCH /api/admin/users/:id/role` with `AuditLog` tracking. Updated Swagger docs and wired routers in `app.js`.
- **Why:** Completes Day 1 auth/RBAC requirements so fans get `403` on admin routes while admins can manage roles with an audit trail.
- **Files changed:** `backend/src/middleware/auth.js`, `backend/src/modules/auth/profile.routes.js`, `backend/src/modules/admin/admin.routes.js`, `backend/src/app.js`, `backend/src/config/swagger.js`, `backend/tests/profile-roles.test.js`, `docs/PROGRESS.md`, `docs/TASK_LOG.md`.
- **Tests added:** 3 integration tests covering profile GET/PATCH + duplicate username 409, unauthenticated 401 + fan 403 on admin route, and admin role promotion + audit log.
- **Walkthrough notes:** `requireRole` runs after `requireAuth` and checks `req.user.role` loaded fresh from MongoDB, ensuring demotions or restrictions apply immediately rather than waiting for JWT expiry.

## T08 — Scoreboard module (2026-12-21)
- **Branch:** `feat/T08-scoreboard`
- **What we did:** Created pure scoreboard calculation module (`formatOvers`, `calculateRunRate`, `calculateRequiredRate`, `createEmptyScoreboard`, `applyBallToScoreboard`) covering legal balls, extras (wides, no-balls, byes, legbyes), batter/bowler lines, run outs, target, and required rate.
- **Why:** Keeps cricket scoring math isolated, pure, deterministic, and easy to unit-test independently from MongoDB and the simulator.
- **Files changed:** `backend/src/modules/balls/scoreboard.js`, `backend/tests/scoreboard.test.js`, `docs/PROGRESS.md`, `docs/TASK_LOG.md`.
- **Tests added:** 4 unit tests in `backend/tests/scoreboard.test.js`.
- **Walkthrough notes:** Wides don't increment batter balls faced; no-balls do. Byes/legbyes don't charge the bowler's runs. Run-outs don't credit bowler wickets. `calculateRequiredRate` returns `null` (never `Infinity`) if 0 balls remain or no target is set.

## T09 — Atomic ball writer (2026-12-21)
- **Branch:** `feat/T09-ball-writer`
- **What we did:** Added `resolveMatch(idOrSlug)` helper (`demo` slug or ObjectId), `writeBallAtomic()` using `Match.findOneAndUpdate(..., { $inc: { lastSeq: 1 } })` backed by the unique `(matchId, seq)` index, updating `Match.scoreboard` and `Innings` snapshot, and `getBallsSince(matchId, sinceSeq)` with safe clamping.
- **Why:** Guarantees gap-free, strictly increasing, duplicate-free `seq` per match even under concurrent writes.
- **Files changed:** `backend/src/modules/matches/matchLookup.js`, `backend/src/modules/balls/ballWriter.js`, `backend/tests/ballWriter.test.js`, `docs/PROGRESS.md`, `docs/TASK_LOG.md`.
- **Tests added:** 3 integration tests covering sequential writes, 10 concurrent writes with unique seq 1..10, negative `since` clamping, and `since > lastSeq`.
- **Walkthrough notes:** Incrementing `lastSeq` via MongoDB's atomic `findOneAndUpdate` ensures two callers can never claim the same `seq`; the unique index acts as a hard DB safety net.

## T10 — Simulator engine (T20) (2026-12-21)
- **Branch:** `feat/T10-simulator-engine`
- **What we did:** Implemented pure T20 simulator engine (`getPhase`, `buildOutcomeWeights`, `pickDeliveryOutcome`, `resolveCurrentParticipants`, `advanceMatchState`) with player-attribute + pitch + phase + chase-pressure weighting, free-hit protection after no-balls, admin forced actions (`boundary`, `wicket`, `extras`), strike/bowler rotation, and innings/match-end detection.
- **Why:** Separates cricket simulation rules from timers and DB I/O so outcomes and edge cases can be deterministically unit-tested.
- **Files changed:** `backend/src/modules/simulator/engine.js`, `backend/tests/simulatorEngine.test.js`, `docs/PROGRESS.md`, `docs/TASK_LOG.md`.
- **Tests added:** 5 unit tests in `backend/tests/simulatorEngine.test.js`.
- **Walkthrough notes:** Passing an injectable `rng` function makes tests deterministic. Free-hit deliveries lower wicket odds to run-out only and force `wicketType = 'run_out'` when triggered.

## T11 — Simulator manager & demo loop (2026-12-21)
- **Branch:** `feat/T11-simulator-manager`
- **What we did:** Added `eventBus.js` (in-memory pub/sub adapter), `lock.js` (in-process per-match lock), and `SimulatorManager` running independent loops per match, enforcing the fixed ball pipeline (atomic write → publish → async non-blocking hooks), restart-safe resume from `lastSeq`, and infinite `demo` loop rollover with monotonically increasing `seq` and old-loop pruning.
- **Why:** Allows many independent matches and guarantees no AI/scoring failure or loop rollover can break `seq` ordering or block ball delivery.
- **Files changed:** `backend/src/modules/realtime/eventBus.js`, `backend/src/modules/simulator/lock.js`, `backend/src/modules/simulator/manager.js`, `backend/tests/simulatorManager.test.js`, `docs/PROGRESS.md`, `docs/TASK_LOG.md`.
- **Tests added:** 4 integration tests covering lock contention between two managers, failing async hook isolation + event publish, `demo` rollover keeping `seq` monotonic, and restart resume without duplicate `seq`.
- **Walkthrough notes:** Events publish to both `match:<id>` and `match:<slug>` channels so clients connecting with `matchId=demo` or its ObjectId both receive live updates.

## T12 — Matches & balls?since APIs (2026-12-21)
- **Branch:** `feat/T12-matches-balls-api`
- **What we did:** Added `GET /api/matches` (with `status`, `format`, `tournament` filters, excluding `archived` by default per P7), `GET /api/matches/:id`, `GET /api/matches/:id/balls?since=` returning exact `{ balls: [...] }` sorted ascending, `GET /api/matches/:id/scorecard`, plus `/api/tournaments`, `/api/teams`, and `/api/players`. Updated Swagger docs.
- **Why:** Delivers the core match feed REST contract and catalogue endpoints needed for both WebSocket fallback and frontend views.
- **Files changed:** `backend/src/modules/matches/{matches.routes,catalogue.routes}.js`, `backend/src/app.js`, `backend/src/config/swagger.js`, `backend/tests/matches.test.js`, `docs/PROGRESS.md`, `docs/TASK_LOG.md`.
- **Tests added:** 4 integration tests covering filters & archived exclusion, ascending `balls?since=` contract, 404 unknown match, scorecard, and catalogue routes.
- **Walkthrough notes:** `resolveMatch` allows `/api/matches/demo/balls?since=0` and ObjectId URLs interchangeably.

## T13 — WebSocket hub: rooms, ball messages, heartbeat (2026-12-21)
- **Branch:** `feat/T13-ws-hub`
- **What we did:** Installed native `ws`, built `createWsHub()` with per-match rooms bound dynamically to `eventBus` (`match:<id>`), single-pass JSON serialization per broadcast, `presence` updates, 20s heartbeat ping/pong with dead-socket termination, and an `onConnectReplay` hook ready for T14. Wired hub and simulator manager into `server.js`.
- **Why:** Delivers low-latency native WebSocket fan-out without Socket.IO overhead and avoids wasting memory on empty rooms.
- **Files changed:** `backend/package.json`, `backend/package-lock.json`, `backend/src/modules/realtime/wsHub.js`, `backend/src/server.js`, `backend/tests/wsHub.test.js`, `docs/PROGRESS.md`, `docs/TASK_LOG.md`.
- **Tests added:** 3 integration tests covering room isolation + ball JSON shape, missing `matchId` rejection (`1008`), and live presence counting.
- **Walkthrough notes:** Each event payload is `JSON.stringify`ed once before looping over sockets in the room — a key step toward efficient fan-out under load.

## T14 — WebSocket reconnect replay with buffer and dedupe (2026-12-21)
- **Branch:** `feat/T14-ws-replay`
- **What we did:** Added `createReplayHandler()` and `flushBufferedMessages()` implementing the subscribe-first → buffer → DB replay → dedupe flush protocol for `/ws?matchId=<id>&since=<seq>`, and wired it into `server.js`.
- **Why:** Guarantees zero gaps and zero duplicate ball messages when fans reconnect during active play (20-point realtime walkthrough requirement).
- **Files changed:** `backend/src/modules/realtime/replayHandler.js`, `backend/src/server.js`, `backend/tests/wsReplay.test.js`, `docs/PROGRESS.md`, `docs/TASK_LOG.md`.
- **Tests added:** 3 tests in `backend/tests/wsReplay.test.js` (pure buffer dedupe unit test, overlapping live-during-replay race test yielding exact `[3,4,5,6]`, negative `since` and `since > lastSeq`).
- **Walkthrough notes:** The socket joins the room and buffers incoming events *before* running `getBallsSince`. While draining the buffer, any `ball` whose `seq` was already sent during replay is skipped via `sentBallSeqs`.

## T15 — Admin simulate endpoint (2026-12-21)
- **Branch:** `feat/T15-simulate-api`
- **What we did:** Added admin-only `POST /api/matches/:id/simulate` supporting `start`, `pause`, `resume`, `speed`, `boundary`, `wicket`, `extras`, `change_innings`, `reset`, and `edit_state` with Zod validation, `AuditLog` entries, and Swagger docs. Wired into `app.js`.
- **Why:** Satisfies the fixed hackathon admin simulate contract (`403` for fans) and gives live demo control during judging.
- **Files changed:** `backend/src/modules/simulator/simulate.routes.js`, `backend/src/app.js`, `backend/src/config/swagger.js`, `backend/tests/simulate.test.js`, `docs/PROGRESS.md`, `docs/TASK_LOG.md`.
- **Tests added:** 4 integration tests covering 401/403 RBAC, action/field validation, full admin control flow + audit logs, and `demo` keeping `status: 'live'` and monotonic `lastSeq` on reset.
- **Walkthrough notes:** `demo` stays live with monotonically increasing `lastSeq` even if an admin triggers `reset`, matching PRD C8.

## T16 — WebSocket load test script (50 clients) (2026-12-21)
- **Branch:** `feat/T16-ws-loadtest`
- **What we did:** Added reusable `backend/src/scripts/loadtest-ws.js` and `npm run loadtest:ws` supporting `--url`, `--clients`, and `--balls` (for both local testing and T44 live-link verification), measuring per-ball delivery count, duplicates, errors, average spread, and max fan-out latency.
- **Why:** Verifies the 20-point realtime criterion (50 concurrent clients receiving every ball within 1 second).
- **Files changed:** `backend/src/scripts/loadtest-ws.js`, `backend/package.json`, `backend/tests/wsLoad.test.js`, `docs/PROGRESS.md`, `docs/TASK_LOG.md`.
- **Tests added:** `backend/tests/wsLoad.test.js` opening 50 real concurrent WebSocket clients against `createWsHub` and asserting 0 errors, 0 duplicates, and max latency < 1000 ms.
- **Walkthrough notes:** The script imports cleanly as a module for Vitest and runs as a CLI via `npm run loadtest:ws -- --url=wss://<host>/ws?matchId=demo`.

## T17 — Prediction API with server-side lock (2026-12-22)
- **Branch:** `feat/T17-predictions-api`
- **What we did:** Added `POST /api/matches/:id/predictions` (`{ innings, over, bucket }`), `GET /api/matches/:id/predictions/me`, server-side lock checking whether any ball (including wide/no-ball) exists for that over, upsert backed by unique `(matchId, userId, innings, over)`, and Swagger docs.
- **Why:** Implements the fixed hackathon prediction contract and guarantees fans cannot bet on an over after it starts or create duplicate predictions.
- **Files changed:** `backend/src/modules/predictions/{predictions.service,predictions.routes}.js`, `backend/src/app.js`, `backend/src/config/swagger.js`, `backend/tests/predictions.test.js`, `docs/PROGRESS.md`, `docs/TASK_LOG.md`.
- **Tests added:** 4 integration tests covering 401/400 validation, upsert replacement, 409 lock even on a wide first ball, and concurrent requests keeping a single doc.
- **Walkthrough notes:** Locking reads from MongoDB `balls` (server truth), never client timestamps, and counts extras like wides/no-balls as starting the over.
