# Krikbuzz Live — Progress Checklist

Source of truth: [PRD.md](./PRD.md) (Appendix B). Tick each item when the code, tests and commit are merged.

## Day 1: Foundation and auth
- [x] T00 GitHub setup: public repo, main and develop, branch protection, PR template, CI workflow (lint, format, tests, build, secret scan) — 2026-12-21, `main` (bootstrap)
- [ ] T00b Deploy workflow (CD) with smoke test; finish after hosting decision P1 (Render backend hook added; frontend host & live secrets TODO)
- [x] T01 Repo setup: folders, ESLint, Prettier, test runner, .env.example, docs files — 2026-12-21, `feat/T01-repo-setup`
- [x] T02 Data models and indexes (users, sessions, teams, players, matches, balls, predictions, chats) — 2026-12-21, `feat/T02-data-models`
- [x] T03 Seed script: teams, players, tournaments, catalogue matches, first admin — 2026-12-21, `feat/T03-seed-script`
- [x] T04 GET /api/health, central error handler, logging, Swagger setup — 2026-12-21, `feat/T04-health-swagger`
- [x] T05 Signup and login with { token, user }, bcrypt, access token — 2026-12-21, `feat/T05-auth-signup-login`
- [x] T06 Refresh rotation, reuse detection, logout, session list and revoke — 2026-12-21, `feat/T06-refresh-sessions`
- [x] T07 Role middleware, admin promote endpoint, profile endpoints — 2026-12-21, `feat/T07-roles-profile`

## Day 2: Simulator, feed, realtime
- [x] T08 Scoreboard module: legal balls, overs, run rate, target (unit tested) — 2026-12-21, `feat/T08-scoreboard`
- [x] T09 Ball writer with atomic seq and unique index — 2026-12-21, `feat/T09-ball-writer`
- [x] T10 Simulator engine: probabilities, phases, extras, wickets, innings end (T20 first) — 2026-12-21, `feat/T10-simulator-engine`
- [x] T11 Simulator manager: many matches, lock, restart safe, demo loop with continuing seq — 2026-12-21, `feat/T11-simulator-manager`
- [x] T12 GET /api/matches, GET /api/matches/:id/balls?since — 2026-12-21, `feat/T12-matches-balls-api`
- [x] T13 /ws hub: rooms, ball messages, heartbeat — 2026-12-21, `feat/T13-ws-hub`
- [x] T14 Reconnect replay with buffer and dedupe by seq — 2026-12-21, `feat/T14-ws-replay`
- [x] T15 POST /api/matches/:id/simulate admin controls — 2026-12-21, `feat/T15-simulate-api`
- [x] T16 WebSocket load test script (50 clients, latency report) — 2026-12-21, `feat/T16-ws-loadtest`

## Day 3: Predictions, chat, first deploy
- [x] T17 Prediction API: validation, lock, upsert, unique index — 2026-12-22, `feat/T17-predictions-api`
- [ ] T18 Over-end scoring (10 / 3 / 0), idempotent, prediction_scored message
- [ ] T19 Match leaderboard plus global, weekly and daily
- [ ] T20 Chat API with save and broadcast, replies, delete own
- [ ] T21 Chat rate limit (5 per 10 seconds)
- [ ] T22 Moderation: blocklist plus Gemini, 422, warning counter, restriction, session revoke
- [ ] T23 Reactions, reports, admin delete, mute, ban, override
- [ ] T24 First production deploy through the CD workflow (backend, database, frontend) and live-link smoke test

## Day 4: AI and scale
- [ ] T25 Gemini client: timeout, retry, quota handling, fallback
- [ ] T26 Commentary queue: one line per ball, number validator, templates, languages
- [ ] T27 Ask the match: intent classifier, data queries, grounded answer, refusal
- [ ] T28 Innings summary with three highlights
- [ ] T29 Redis pub/sub for 2 instances; works without Redis
- [ ] T30 Match archival job (7 days)

## Day 5: Frontend
- [ ] T31 App shell, navigation, auth screens, state setup
- [ ] T32 Home, Live, All Matches, Tournaments, Teams, Players
- [ ] T33 Match centre: Overview, Scorecard, Commentary with live updates and reconnect
- [ ] T34 Predictions tab, leaderboards page
- [ ] T35 Chat tab and Community page
- [ ] T36 Ask AI tab, audio controls, voice input
- [ ] T37 3D stadium and ball (lazy, with fallback)
- [ ] T38 Profile page: details and sessions

## Day 6: Admin, bonus, polish
- [ ] T39 Admin dashboard: users, match creation, simulator controls, moderation
- [ ] T40 Test formats: ODI and Test rules in simulator
- [ ] T41 Bonus: wicket push notifications
- [ ] T42 Bonus: PWA with offline scorecard
- [ ] T43 Accessibility and loading, empty and error state pass
- [ ] T44 Load test against the live link and fix findings

## Day 7: Submission (before 27 Dec, 11:59 PM IST)
- [ ] T45 README: setup, .env.example, test logins, feature status, AI usage log
- [ ] T46 ARCHITECTURE.md: diagram, data model, trade-offs, 100,000 fan analysis
- [ ] T47 Secret scan of repo and history; incognito test of live link
- [ ] T48 Final walkthrough rehearsal using docs/TASK_LOG.md
- [ ] T49 Submit repo link, live link, and 3-line description (600 characters or fewer)

## Decisions to settle (update as you answer)
- [x] P1 Hosting for the always-on backend (Render for backend + MongoDB; frontend host still to confirm before T24)
- [x] P2 Redis hosting and fallback behaviour
- [x] P3 Browser speech instead of server TTS
- [x] P4 Moderation fallback
- [x] P5 Commentary fallback
- [x] P6 IST for daily and weekly leaderboards
- [x] P7 Archived matches stay readable
- [x] P8 Historical questions limited to stored data
- [x] P9 Build order by priority
