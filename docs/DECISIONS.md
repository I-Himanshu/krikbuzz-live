# Krikbuzz Live — Decisions Log

Status legend: **Confirmed** (approved by developer, final), **Proposed** (needs approval), **Rejected**.

## Confirmed (from PRD Section 4.1)

| Date | ID | Decision | Reason | Alternatives | Status |
|---|---|---|---|---|---|
| 2026-12-21 | C1 | Public GitHub repo, README.md, ARCHITECTURE.md, commits across the days, no secrets in repo or history | Hackathon submission requirement | Private repo (not allowed) | Confirmed |
| 2026-12-21 | C2 | Solo developer, full-time availability | Team scope | Multi-dev team | Confirmed |
| 2026-12-21 | C3 | Real teams, players and match names; simulated deliveries; clearly labelled as simulated | Rich realistic UX without paid live feeds | Fictional teams / paid API | Confirmed |
| 2026-12-21 | C4 | All formats (T20I, ODI, Test) and competitions (international, domestic, IPL, WPL, BBL, PSL, The Hundred) | Full catalogue coverage | T20 only | Confirmed |
| 2026-12-21 | C5 | Pre-populated match catalogue plus admin match creation | Immediate demo value + admin workflow | Empty DB | Confirmed |
| 2026-12-21 | C6 | Many matches run at once, each fully independent (state, seq, room, predictions, chat) | Multi-match scalability requirement | Single global match | Confirmed |
| 2026-12-21 | C7 | Hybrid simulator: player-aware probabilities plus phase scenarios | Realistic match flow | Pure uniform random | Confirmed |
| 2026-12-21 | C8 | Admin controls: start, pause, resume, speed, force boundary/wicket/extras, change innings, reset, edit state; `demo` always loops | Live demo control and judging | Read-only sim | Confirmed |
| 2026-12-21 | C9 | Email and password only; no verification/reset emails; access + refresh tokens; multiple sessions with list and revoke | Hackathon auth scope + security | OAuth / magic links | Confirmed |
| 2026-12-21 | C10 | Profile fields: unique username, display name, avatar, favourite team, country, timezone | Fan personalisation | Minimal name/email only | Confirmed |
| 2026-12-21 | C11 | Predictions in all formats; editable until over starts; final one scores; 10 exact / 3 adjacent | Core engagement + hackathon contract | Lock on first submit | Confirmed |
| 2026-12-21 | C12 | Leaderboards: match, global all-time, weekly, daily | Competitive retention | Match-only leaderboard | Confirmed |
| 2026-12-21 | C13 | Public match chat only (text, emoji reactions, replies, avatars/usernames, timestamps, delete own, report, admin delete/mute/ban) | Focused community scope | Private DMs / team rooms | Confirmed |
| 2026-12-21 | C14 | Pre-publish moderation; abusive text returns 422; 3 warnings, 4th restricts account & revokes sessions; admin override | Safety & fair community | Post-publish moderation | Confirmed |
| 2026-12-21 | C15 | Gemini free-tier models for commentary, Ask the match, moderation and innings summary | Zero budget + PRD stack | Paid LLM APIs | Confirmed |
| 2026-12-21 | C16 | Situation-aware commentary in English, Hindi, Hinglish; audio with mute/volume/speed/voice; off until enabled | Immersive UX + accessibility | English text only | Confirmed |
| 2026-12-21 | C17 | Ask the match: text and voice input, spoken answers, 5 question types (stats, comparisons, situation, history, rules) | Complete AI experience | Text-only stats Q&A | Confirmed |
| 2026-12-21 | C18 | Innings summary with 3 highlights after each innings | Match recap value | Manual summary | Confirmed |
| 2026-12-21 | C19 | Immersive dark UI with lazy-loaded 3D and static fallback on mobile | Visual polish + mobile perf | Always-on heavy 3D | Confirmed |
| 2026-12-21 | C20 | Navigation and match centre tabs as listed in PRD C20 | Clear IA and parity | Ad-hoc layout | Confirmed |
| 2026-12-21 | C21 | Stack: React/Vite/Tailwind/shadcn/RTK/TanStack Query/R3F+Drei; Node/Express (JS ESM); MongoDB+Mongoose; Redis; BullMQ; native `ws` | PRD confirmed stack | Socket.IO / TypeScript | Confirmed |
| 2026-12-21 | C22 | Swagger docs, ESLint, Prettier, 2–5 tests per API, tests for every feature | Engineering quality (15 pts) | Untested prototype | Confirmed |
| 2026-12-21 | C23 | Completed matches archived after 7 days | Keep active queries fast | Keep forever in active list | Confirmed |
| 2026-12-21 | C24 | Zero hosting budget | Hackathon constraint | Paid cloud tiers | Confirmed |
| 2026-12-21 | C25 | Git workflow: `main` (production) and `develop` (integration/default), one branch per task, PR for every change, merge commits (no squash), both protected | Clean traceable history across days | Direct commits to main / squash | Confirmed |
| 2026-12-21 | C26 | All commits and PRs use the developer's own git and GitHub identity; no AI author, bot account, or AI attribution in git metadata | Authorship rule (AI use disclosed in README) | Co-authored-by trailers | Confirmed |
| 2026-12-21 | C27 | GitHub Actions CI on every PR and push (lint, format, tests, build, secret scan); CD deploys on push to `main` with smoke test | Automated quality gate + reliable deploys | Manual deploys | Confirmed |

## Product & Infrastructure Proposals (PRD Section 4.2 — Answered)

| Date | ID | Decision | Reason | Alternatives | Status |
|---|---|---|---|---|---|
| 2026-12-21 | P1 | Deploy backend on **Render** and database on **MongoDB** (Atlas M0). Frontend static host to be finalized before T24 (Render Static Site, Cloudflare Pages, or Vercel). | Developer choice for zero-budget setup | Oracle Cloud Always Free VM, Fly.io, Koyeb (note: monitor Render Free sleep behavior for always-on `demo` match and 50-client WS test) | Confirmed |
| 2026-12-21 | P2 | Use Redis for pub/sub, locks, rate limits, and BullMQ when `REDIS_URL` is configured, with graceful in-memory/in-process fallback when unset | Avoids hard crash and Upstash command exhaustion | Mandatory Redis instance | Confirmed |
| 2026-12-21 | P3 | Use browser Web Speech API (`SpeechSynthesis` + `SpeechRecognition`) for commentary audio and voice input; remove server `tts` queue | Zero cost, zero quota, zero latency, never blocks live feed | Server-side TTS service | Confirmed |
| 2026-12-21 | P4 | Moderation runs fast local blocklist first, then Gemini (2s timeout); if Gemini fails/times out, local result decides | Keeps chat fast and available during quota limits | Fail-closed blocking on Gemini outage | Confirmed |
| 2026-12-21 | P5 | Commentary uses rate-limited Gemini queue per ball; template fallback if quota or latency fails so every ball gets one line | Free Gemini quota cannot cover bursts across many matches | Drop commentary on failure | Confirmed |
| 2026-12-21 | P6 | Daily and weekly leaderboard windows use IST (Asia/Kolkata, UTC+5:30) | Simple, consistent with hackathon timezone | UTC windows | Confirmed |
| 2026-12-21 | P7 | Archived matches (after 7 days) remain readable (read-only) but are excluded from active-match queries | Preserves history without slowing active feeds | Hard delete / hide entirely | Confirmed |
| 2026-12-21 | P8 | Ask the match "historical" questions answer only from stored data (seeded player profiles, past simulated matches) and otherwise refuse | Guarantees "never invent a number" rule | Open-ended LLM recall | Confirmed |
| 2026-12-21 | P9 | Build order prioritizes mandatory hackathon contract items first, then good-to-have, then bonus; nothing in C1–C27 is removed | Protects high-point realtime and contract criteria | Build bonus features early | Confirmed |

## Engineering Decisions

| Date | ID | Decision | Reason | Alternatives | Status |
|---|---|---|---|---|---|
| 2026-12-21 | D01 | Separate `backend/` and `frontend/` `package.json` + lockfiles (no npm workspace hoisting) | Simpler Render and static-host deploys; independent dependency trees | Root npm workspaces | Confirmed |
| 2026-12-21 | D02 | GitHub repo name set to `I-Himanshu/krikbuzz-live` (public), `develop` as default branch | Matches product name "Krikbuzz Live"; can rename later if needed | `krikbuzz` | Confirmed |
| 2026-12-21 | D03 | Node.js `22` LTS pinned in CI and CD workflows | Matches developer's installed runtime (`v22.23.2`) | Node 20 LTS | Confirmed |
| 2026-12-21 | D04 | Use `workflow_run` trigger in `deploy.yml` watching `CI` completion on `main` pushes | Ensures CD runs strictly after `ci` passes on `main` | Duplicate CI steps inside deploy workflow | Confirmed |
| 2026-12-21 | D05 | Use Vitest + Supertest + `mongodb-memory-server` for backend tests and Zod for environment validation | Fast ESM-native test runner, real MongoDB semantics in CI with zero secrets, fail-fast env parsing | Jest (extra ESM config), Joi | Confirmed |
| 2026-12-21 | D06 | Store `over` as 0-based integer in DB (`0`..`19` for T20); display `overs` as `x.y` from legal balls only; address `demo` via `match.slug = 'demo'` | Avoids off-by-one bugs between `over` and `x.y` notation, and lets `/api/matches/demo/...` and `/ws?matchId=demo` work seamlessly | 1-based `over` in DB | Confirmed |
| 2026-12-21 | D07 | Futuristic sports-broadcast visual identity: dark immersive UI, selective lazy-loaded Three.js 3D stadium + animated cricket ball + match transitions, interactive player cards, dynamic score animations, modern typography, responsive mobile-first layouts; keep scorecards, stats, chat, and commentary lightweight and accessible (with static fallback on mobile/reduced-motion) | Delivers high-impact broadcast feel without hurting mobile performance, accessibility, or live feed speed (reinforces C19) | Heavy always-on 3D / flat light theme | Confirmed |
