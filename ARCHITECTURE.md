# Krikbuzz Live — Architecture

> Working skeleton created in **T01**. Data model schemas will be finalized in **T02**, and the full 100,000-fan scaling analysis will be completed in **T46**.

## System Overview

```mermaid
flowchart LR
  Client["React + Vite Client"] -->|REST /api| API["Express API"]
  Client -->|WebSocket /ws| Hub["ws Hub"]
  Sim["Simulator Manager"] --> BallWriter["Atomic Ball Writer"]
  BallWriter --> DB[("MongoDB")]
  BallWriter --> Bus["Pub/Sub (Redis or In-Memory)"]
  Bus --> Hub
  BallWriter --> Queue["Async Queue (BullMQ or In-Process)"]
  Queue --> Workers["Commentary / Scoring / Summary / Push"]
  Workers --> Gemini["Gemini API (with fallback)"]
  Workers --> DB
```

## Fixed Ball Pipeline Order

1. Simulator generates delivery.
2. Atomic MongoDB write stores the ball with incremented `seq` and updates the scoreboard snapshot.
3. Publish event to Redis channel `match:<id>` (or in-memory bus when `REDIS_URL` is unset).
4. Broadcast to connected `/ws` clients in that match room.
5. Enqueue async work (commentary, over-end prediction scoring, innings summary, wicket push).

No AI, audio, or Redis failure may block or delay a ball.

## Backend Feature Modules

See [backend/src/modules/README.md](backend/src/modules/README.md).

## Frontend Feature Modules

See [frontend/src/features/README.md](frontend/src/features/README.md).

## Data Model

| Collection | Key Fields & Indexes |
|---|---|
| `users` | `email` (unique), `passwordHash`, `role` (`fan`/`admin`), `username` (unique sparse), `warningCount`, `status`, profile fields |
| `sessions` | `userId`, `familyId`, `refreshTokenHash` (unique), `device`, `lastActiveAt`, `expiresAt` (TTL), `revokedAt`, `replacedByHash` |
| `tournaments` | `code` (unique), `name`, `format`, `category`, `season` |
| `teams` | `code` (unique), `name`, `shortName`, `category`, `country`, colors |
| `players` | `slug` (unique), `teamId`, `teamCode`, `role`, `attributes`, `careerStats` |
| `matches` | `slug` (unique, includes `demo`), `format`, `status`, `lastSeq`, `demoLoopCount`, `teams`, `simState`, `scoreboard`, `archivedAt` |
| `innings` | unique `(matchId, loopNumber, inningsNumber)`, runs, wickets, legalBalls, extras, target, status |
| `balls` | unique `(matchId, seq)`, index `(matchId, innings, over)`, `legal`, `runs`, `extras`, `extraType`, `wicket`, `totals` snapshot |
| `commentary` | unique `(matchId, seq, lang)`, `text`, `style`, `source`, `validated` |
| `inningsSummaries` | unique `(matchId, loopNumber, innings)`, `highlights` (3 items), `facts` |
| `predictions` | unique `(matchId, userId, innings, over)`, `bucket`, `lockedAt`, `scored`, `points` |
| `predictionResults` | unique `(matchId, userId, innings, over)`, index `(scoredAt, points)`, `predictedBucket`, `actualBucket`, `points` |
| `chats` | index `(matchId, createdAt)`, `userId`, `text`, `replyTo`, `reactions`, `deleted`, `moderationStatus` |
| `chatReports` | unique `(chatId, reporterId)`, `reason`, `status` |
| `moderationLogs` | `userId`, `action`, `reason`, `source`, `actorId`, `createdAt` |
| `notifications` | `userId`, `matchId`, `type`, `read`, optional Web Push `subscription` |
| `auditLogs` | `actorId`, `action`, `targetType`, `targetId`, `details` |

## Key Trade-offs

- **Single Node process first:** keeps debugging, simulator locking, and local development simple while Redis pub/sub allows horizontal scaling to multiple instances.
- **Optional Redis (`P2`):** prevents hard failure when `REDIS_URL` is unset or quota-limited.
- **Browser Web Speech (`P3`):** eliminates server-side TTS latency and quota usage.
- **Render + MongoDB (`P1`):** zero-budget deployment; monitor Render Free sleep behavior for the endless `demo` match and 50-client WS test.

## What Breaks First at 100,000 Fans

*(To be expanded with numbers and mitigation plan in T46.)*
