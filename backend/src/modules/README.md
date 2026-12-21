# Backend Feature Modules

Each module follows the same layout: `routes`, `controller`, `service`, `model`, and `tests`.

- `auth/` — signup, login, refresh token rotation, reuse detection, sessions, roles
- `matches/` — match catalogue, match detail, scorecard, tournament/team/player queries
- `simulator/` — match probability engine, phase scenarios, multi-match manager, `demo` loop
- `balls/` — atomic per-match `seq` writer, ball history (`?since=`), scoreboard integration
- `realtime/` — native `ws` hub, rooms, heartbeat, Redis/in-memory pub/sub, reconnect replay
- `predictions/` — over predictions, server-side lock, idempotent 10/3/0 scoring
- `leaderboards/` — match, global, weekly, and daily (IST) leaderboards
- `chat/` — public match chat, replies, emoji reactions, delete own, reports, rate limiting
- `moderation/` — local blocklist + Gemini moderation, warnings, restrictions, audit logs
- `ai/` — Gemini client, commentary queue + validator, Ask the match, innings summaries
- `admin/` — match creation, simulator controls, role promotion, moderation overrides
