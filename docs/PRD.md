# Krikbuzz Live: Product Requirements Document
 
Version 1.0 · Solo developer · Build window 21 Dec to 27 Dec 2026, 11:59 PM IST · Live link must stay up until 31 Jan
 
Companion files: `ANTIGRAVITY_PROMPT.md` (agent instructions), `PROGRESS.md` (checklist), `DECISIONS.md` (decision log), `TASK_LOG.md` (what was done and why).
 
**Status legend.** Confirmed means the developer approved it in discovery. Proposed means it is a recommendation and not yet approved. The agent must not treat Proposed items as final until they are changed to Confirmed in `DECISIONS.md`.
 
## 1. Product summary
 
Krikbuzz Live is a mobile-first, real-time cricket match centre. Fans open a match and see a live scoreboard, a ball-by-ball feed with AI commentary, make over-by-over predictions, climb leaderboards, chat with other fans, and ask an AI questions answered only from stored match data. Matches use real teams, players and tournament names, but every delivery is simulated and clearly labelled as simulated. An always-live match with id `demo` produces at least one ball every 3 seconds and loops forever.
 
**Direction (Confirmed):** competition-focused. Every mandatory requirement works on the live link, engineering practices are followed, and the look is an immersive dark sports experience with selective Three.js.
 
## 2. Goals and success criteria
 
| Area (points) | Success means |
|---|---|
| Auth and roles (10) | Signup, login, refresh, roles enforced on the server, admin-only simulate returns 403 for fans |
| Live feed and data model (12) | Every ball stored with a per-match increasing `seq`; scorecard correct to the ball |
| Realtime (20) | 50 clients each receive every ball within 1 second; reconnect with `since` replays missed balls in order before live ones |
| Predictions (15) | Locking, scoring 10/3/0, one prediction per fan per over, live leaderboard |
| Chat (10) | Realtime, 5 messages per 10 seconds, abusive text blocked with 422 |
| AI (18) | One grounded commentary line per ball, never blocking the feed; Ask the match never invents numbers and refuses what data cannot answer |
| Engineering (15) | Contract tests, unit tests, docs, commit history across the days, good UX |
| Bonus (+30) | Wicket push notifications, offline PWA scorecard, voice Ask the match |
 
**Non-goals:** real email, forgot-password, XP and achievements, private messages, team chat rooms, real live cricket data feeds.
 
## 3. Users and roles (Confirmed)
 
- **Fan:** signs up with email and password, edits profile (unique username, display name, avatar, favourite team, country, timezone), predicts, chats, asks the AI, manages sessions.
- **Admin:** everything a fan can do, plus match creation, simulator controls, moderation, and promoting users to admin. The first admin comes from a seed script. Signup never creates an admin.
 
## 4. Decision register
 
### 4.1 Confirmed
 
| # | Decision |
|---|---|
| C1 | Public GitHub repo, README.md, ARCHITECTURE.md, commits across the days, no secrets in repo or history |
| C2 | Solo, full-time availability |
| C3 | Real teams, players and match names; simulated deliveries; labelled as simulated |
| C4 | All formats (T20I, ODI, Test) and competitions (international, domestic, IPL, WPL, BBL, PSL, The Hundred) |
| C5 | Pre-populated match catalogue plus admin match creation |
| C6 | Many matches run at once, each fully independent (state, seq, room, predictions, chat) |
| C7 | Hybrid simulator: player-aware probabilities plus phase scenarios (powerplay, middle, death, collapse, partnership, close finish) |
| C8 | Admin controls: start, pause, resume, speed, force boundary, force wicket, force extras, change innings, reset, edit state. The `demo` match always loops regardless |
| C9 | Email and password only; no verification, no reset emails; access plus refresh tokens; multiple sessions with a session list and per-session revoke |
| C10 | Profile: username, display name, avatar, favourite team, country and timezone |
| C11 | Predictions in all formats; editable until the over starts; only the final one scores; 10 for exact bucket, 3 for adjacent |
| C12 | Leaderboards: match, global all-time, weekly, daily |
| C13 | Public match chat only. Features: text, emoji reactions, replies, avatars and usernames, timestamps, delete own, report, admin delete/mute/ban |
| C14 | Moderation checks before publishing; abusive text returns 422; three warnings, fourth violation restricts the account and revokes sessions; admin can override |
| C15 | Gemini free-tier models for commentary, Ask the match, moderation and innings summary |
| C16 | Commentary style adapts to the match situation; English, Hindi and Hinglish; commentary has audio with mute, volume, speed and voice controls; audio is off until the fan enables it |
| C17 | Ask the match supports text and voice input, spoken answers, and five question types (stats, comparisons, situation, history, rules) |
| C18 | Innings summary with three highlights after each innings |
| C19 | Immersive dark UI with lazy-loaded 3D, static fallback on mobile |
| C20 | Navigation: Home, Live, All Matches, Tournaments, Teams, Players, Leaderboards, Community, AI Assistant, Profile, Admin. Match centre tabs: Overview, Scorecard, Commentary, Predictions, Chat, Ask AI |
| C21 | Stack: React + Vite, Tailwind, shadcn/ui, Redux Toolkit, TanStack Query, React Three Fiber + Drei; Node + Express in JavaScript; MongoDB with Mongoose; Redis; BullMQ; native `ws` WebSocket (no Socket.IO) |
| C22 | Swagger docs, ESLint, Prettier, 2 to 5 tests per API, tests for every feature |
| C23 | Completed matches archived after 7 days |
| C24 | Zero hosting budget |
| C25 | Git workflow: `main` (production) and `develop` (integration), one branch per task, pull request for every change, merge commits (no squash), both branches protected |
| C26 | All commits and PRs use the developer's own git and GitHub identity; no AI author, bot account or AI attribution in git metadata |
| C27 | GitHub Actions: CI on every PR and push (lint, format, tests, build, secret scan); CD deploys on push to `main` with a smoke test |
 
### 4.2 Proposed (need approval)
 
| # | Proposal | Why |
|---|---|---|
| P1 | Run API, WebSocket hub, simulators and workers in one always-on process on a free always-on host, with Redis on the same host. Candidates: Oracle Cloud Always Free VM, Fly.io, Koyeb. Frontend on Cloudflare Pages or Vercel; database on MongoDB Atlas M0 | Render Free sleeps, which breaks the endless demo and the 50-client test |
| P2 | Redis is used for pub/sub, locks, rate limit and BullMQ, but the app also starts without `REDIS_URL` (in-memory pub/sub and in-process queue) | Upstash free command limits could run out with BullMQ polling |
| P3 | Use the browser Web Speech API for commentary audio (SpeechSynthesis) and voice input (SpeechRecognition); remove the server `tts` queue | Free, no quota, no latency, and audio cannot block the feed |
| P4 | Moderation: fast local blocklist first, then Gemini with a 2-second timeout; if Gemini fails, the local result decides | Keeps chat quick and available when quota is used up |
| P5 | Commentary: Gemini is called per ball through a rate-limited queue; if quota or latency fails, a template line is used so every ball still gets one line | Free quota cannot cover many matches at once |
| P6 | Daily and weekly windows use IST | Simple and consistent |
| P7 | Archived matches stay readable (read-only) but leave active-match queries | Matches "archive after 7 days" without losing history |
| P8 | Ask the match "historical" questions answer only from stored data (seeded player profiles, past simulated matches) and otherwise refuse | Satisfies "never invent a number" |
| P9 | Build order: mandatory contract first, then good-to-have, then the rest; nothing in C is removed, only ordered | Protects the 20-point realtime test |
 
## 5. Functional requirements
 
### 5.1 Auth and sessions
- `POST /api/auth/signup {email,password,name}` and `POST /api/auth/login {email,password}` return `{ token, user }`. `token` is the access JWT (15 minutes). A refresh token (7 days) is set as an HttpOnly cookie and rotated on every refresh. Reusing an old refresh token revokes that session family.
- Passwords hashed with bcrypt. Roles checked by middleware on every protected route.
- Users can list sessions (device, last active), revoke one, or log out everywhere.
- A restricted or banned user cannot log in and existing sessions are revoked.
- **Acceptance:** wrong password gives 401; duplicate email gives 409; a fan calling an admin route gets 403; no token gives 401.
 
### 5.2 Match catalogue and data
- Seeded teams, players (batting and bowling attributes), tournaments, venues and matches covering every format and competition in C4.
- `GET /api/matches` returns active matches with status, teams, format and the current score summary. Filters: status, tournament, format.
- Admin creates a match by picking tournament, format, teams, playing XI and venue.
 
### 5.3 Simulator
- One simulator loop per running match. A Redis lock (or an in-process guard when Redis is off) guarantees only one owner per match.
- Each tick: pick outcome from probabilities shaped by batter, bowler, format rules, pitch, phase and required rate; write the ball and update the scoreboard; then publish to WebSocket. Commentary is queued after the publish.
- Rules: wide and no-ball do not count as legal balls and add a run; free hit after a no-ball in limited overs; wickets and new batter; innings end by overs, wickets or target; Test follows days, declarations and follow-on in simplified form.
- `demo` match: a T20 that starts a new game as soon as one ends. `seq` never resets, so it keeps increasing across loops. Interval is 3 seconds or faster. Old loops are pruned after a few games.
- `POST /api/matches/:id/simulate` (admin only) takes `{action: start|pause|resume|speed|boundary|wicket|extras|change_innings|reset|edit_state, ...}`.
 
### 5.4 Live feed and scoreboard
- Each ball document: `matchId, seq, innings, over, ballInOver, legal, batter, bowler, runs, extras, extraType, wicket, wicketType, totals snapshot, createdAt`.
- `seq` comes from an atomic per-match counter (`findOneAndUpdate` with `$inc`). A unique index on `(matchId, seq)` prevents duplicates.
- Scoreboard fields: runs, wickets, overs as `x.y` from legal balls only, run rate = runs / legal balls × 6, target, required rate, batter and bowler lines. It updates in the same operation as the ball write.
- `GET /api/matches/:id/balls?since=<seq>` returns `{ balls: [...] }` for every ball with `seq` greater than `since`, in ascending order.
 
### 5.5 Realtime (WebSocket)
- Endpoint `/ws?matchId=<id>&since=<seq>` using the `ws` library. Every ball message is JSON with `"type": "ball"` and an integer `seq`.
- On connect: subscribe to the match room first and buffer live messages, then send all stored balls after `since` in order, then flush the buffer, dropping any `seq` already sent. This gives no gaps and no duplicates.
- Other message types: `commentary`, `scoreboard`, `chat`, `prediction_locked`, `prediction_scored`, `leaderboard`, `summary`, `presence`.
- Heartbeat ping every 20 seconds; dead sockets removed. The client reconnects with exponential backoff and sends its last `seq`.
- Two instances: each publishes to Redis channel `match:<id>`, each broadcasts to its own sockets.
 
### 5.6 Predictions
- `POST /api/matches/:id/predictions {innings, over, bucket}` with bucket `0-5`, `6-10` or `11+`. Posting again for the same over replaces the earlier prediction.
- Allowed only for an over that has not started. The over starts when its first delivery is recorded (server time of the ball, not the client). After that the API returns 409.
- Unique index `(matchId, userId, innings, over)`, so concurrent requests cannot create two.
- After an over completes, runs in that over (including extras) decide the bucket. Exact bucket gives 10, neighbouring bucket gives 3, otherwise 0. Scoring is idempotent.
- Leaderboards: `GET /api/matches/:id/leaderboard` for the match; `GET /api/leaderboards?scope=global|weekly|daily` for the others. Updated live through WebSocket.
 
### 5.7 Chat and moderation
- `POST /api/matches/:id/chat {text, replyTo?}`. Order: auth, restriction check, rate limit (5 per 10 seconds per user, returns 429), validation, moderation, save, broadcast.
- Abusive text returns 422 with a reason. A violation counter per user gives warnings 1 to 3 and restriction on the fourth.
- Also: reactions, delete own, report, admin delete/mute/ban/override. Every moderation action is written to `moderationLogs`.
 
### 5.8 AI
- **Commentary:** the prompt receives only the ball JSON and a small situation summary (phase, required rate, pressure). Style adapts to the situation. The language (English, Hindi, Hinglish) is chosen by the fan. A validator checks that any number in the line exists in the ball data; otherwise the template line is used. Stored in `commentary` by `(matchId, seq, lang)` and pushed as a `commentary` message.
- **Ask the match:** step 1, classify the question into an intent (top scorer, wickets, run rate, comparison, situation, rules, history, unsupported). Step 2, run fixed database queries for that intent. Step 3, Gemini phrases an answer using only the returned facts. Step 4, a check confirms every number in the answer appears in the facts. If the data cannot answer, the reply says so. Returns `{ answer }`.
- **Innings summary:** when an innings ends, a job builds three highlights from stored balls (top performer, turning point, best over) and Gemini phrases them.
- **Failure rule:** no AI error may delay or stop a ball.
 
### 5.9 Profile, admin dashboard, bonus
- Profile page with the fields from C10 and the session list.
- Admin dashboard: users and roles, matches and simulator controls, reports queue, moderation log.
- Bonus: wicket Web Push through a service worker; PWA with offline scorecard from the last cached state; voice Ask the match.
 
## 6. API contract
 
The first group is fixed by the hackathon and must be kept exactly.
 
| Method and path | Auth | Result |
|---|---|---|
| GET `/api/health` | none | `{ "status": "ok" }` |
| POST `/api/auth/signup`, `/api/auth/login` | none | `{ token, user }` |
| GET `/api/matches` | none | list of matches |
| GET `/api/matches/:id/balls?since=` | none | `{ balls: [] }` |
| WS `/ws?matchId=&since=` | none | ball messages with `type` and `seq` |
| POST `/api/matches/:id/predictions` | fan | saved prediction |
| GET `/api/matches/:id/leaderboard` | none | ranked list |
| POST `/api/matches/:id/chat` | fan | message, or 422, or 429 |
| POST `/api/matches/:id/ask` | fan | `{ answer }` |
| POST `/api/matches/:id/simulate` | admin | simulator state |
 
Supporting endpoints (names can change, but they must appear in Swagger): `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET/DELETE /api/auth/sessions`, `GET/PATCH /api/me`, `GET /api/matches/:id`, `GET /api/matches/:id/scorecard`, `GET /api/matches/:id/commentary`, `GET /api/matches/:id/summary`, `GET /api/matches/:id/chat`, `POST /api/chat/:messageId/react|report`, `DELETE /api/chat/:messageId`, `GET /api/leaderboards`, `GET /api/teams`, `GET /api/players`, `GET /api/tournaments`, and admin routes `POST /api/admin/matches`, `PATCH /api/admin/users/:id/role`, `POST /api/admin/moderation/...`.
 
## 7. Data model (MongoDB)
 
`users`, `sessions`, `teams`, `players`, `tournaments`, `matches` (status, format, `lastSeq`, scoreboard snapshot, `archivedAt`), `innings`, `balls` (unique `matchId+seq`), `commentary`, `inningsSummaries`, `predictions` (unique `matchId+userId+innings+over`), `predictionResults`, `chats`, `chatReports`, `moderationLogs`, `notifications`, `auditLogs`. Keep fields minimal; the agent proposes exact schemas in ARCHITECTURE.md during Task T02.
 
## 8. Architecture
 
React client talks to the Express API (REST) and the `ws` hub. A simulator manager owns one loop per running match. The ball pipeline is: generate, write to MongoDB, update scoreboard, publish (Redis or in-memory), broadcast to sockets, then enqueue commentary, notifications and prediction scoring. Workers consume queues. Node runs as a single process in the first version so that it is easy to reason about; the Redis publish step is what lets a second instance work.
 
**Walkthrough answers the repo must support:**
- *Reconnect:* the client sends its last `seq`; the server subscribes, replays from the database in order, then flushes the buffer without duplicates.
- *AI inventing stats:* the model only phrases facts that code fetched, and a number check rejects anything else.
- *First break at 100,000 fans:* a single Node process (socket count and fan-out time) and the 3-second broadcast of the same payload; mitigations are more instances behind Redis, serialising each message once, batching writes, and a CDN-friendly polling fallback.
 
## 9. Non-functional requirements
 
- Ball to client within 1 second at 50 clients. Target under 300 ms.
- Security: Helmet, CORS allow-list, input validation (Zod), rate limits on auth and AI routes, no secrets in the repo, `.env.example` provided.
- Reliability: AI, TTS and Redis failures degrade gracefully; health check endpoint; structured logs with Pino.
- Accessibility: keyboard navigation, visible focus, ARIA live region for score changes, labels on controls, reduced-motion respected.
- 3D: lazy loaded, off on small screens or low-power devices, never on scorecard, chat or feed screens.
- Every screen has loading, empty and error states.
 
## 10. Edge cases to test
 
Reconnect with `since` larger than the last `seq` or negative; duplicate WebSocket connections; two simultaneous predictions for one over; prediction exactly as the over starts; prediction scoring run twice; chat burst of 6 messages; moderation timeout; Gemini 429; simulator restart (resume from `lastSeq`, no duplicate seq); two instances starting the same match; admin edits state while a ball is being written; a wide or no-ball as the first delivery of an over; innings ending mid-over; demo loop rollover.
 
## 11. Test strategy
 
Vitest or Jest with Supertest and an in-memory MongoDB. Each API has 2 to 5 tests (success, validation, auth, role, boundary). Unit tests for the simulator rules, scoreboard maths, bucket scoring, rate limiter, number validator and intent classifier. WebSocket tests for ordering, replay and 50 concurrent clients. Include a script `npm run loadtest:ws` that opens 50 sockets and reports the max latency per ball. Run the same script against the deployed URL before submitting. Tests mock Gemini and Redis so CI needs no secrets.
 
## 12. Git workflow and CI/CD
 
- Branches: `main` (production), `develop` (integration, default), one `feat/Txx-name` (or `fix/`, `docs/`, `test/`, `chore/`) branch per task, `hotfix/` from `main` when needed.
- Every change goes through a pull request. Both long-lived branches are protected: PR required, `ci` check required, no force push, no deletion. No approvals required (solo).
- Merge method: merge commit, so every small commit stays in history across the days.
- Releases: `develop` to `main` at the end of each day and after each milestone.
- CI (GitHub Actions) on every PR and push to `main` or `develop`: install, ESLint, Prettier check, backend tests, frontend build, secret scan.
- CD: on push to `main` after CI passes, deploy backend and frontend, then smoke test `GET /api/health` and one WebSocket ball. Deploy target depends on P1. Deploy credentials only in GitHub Actions secrets.
- Identity: commits and PRs use the developer's own git and GitHub identity. AI tool use is disclosed in the README AI usage log.
 
## 13. Milestones
 
| Day | Goal |
|---|---|
| Mon 21 | GitHub setup and CI, repo, tooling, docs skeleton, models, seed, auth and roles, health, Swagger |
| Tue 22 | Simulator core, `demo` match, balls and scoreboard, `balls?since`, `/ws` with replay |
| Wed 23 | Predictions and leaderboards, chat, rate limit, moderation, deploy backend and frontend (early) |
| Thu 24 | Commentary queue, Ask the match, innings summary, Redis pub/sub on two instances |
| Fri 25 | Frontend screens, match centre, 3D, audio and voice, profile, admin dashboard |
| Sat 26 | Admin match creation and controls, bonus features, accessibility, load test on live link |
| Sun 27 | Docs, README test logins and AI usage log, final checks, submit before 11:59 PM |
 
Deploy by Day 3 so that live-link problems show up early. Submit with margin, not at the deadline.
 
