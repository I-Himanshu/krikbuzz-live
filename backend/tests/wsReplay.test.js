import http from 'node:http';
import { WebSocket } from 'ws';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { writeBallAtomic } from '../src/modules/balls/ballWriter.js';
import { Ball, Innings, Match } from '../src/modules/models.js';
import { createInMemoryEventBus } from '../src/modules/realtime/eventBus.js';
import {
  createReplayHandler,
  flushBufferedMessages,
} from '../src/modules/realtime/replayHandler.js';
import { createWsHub } from '../src/modules/realtime/wsHub.js';
import { seedDatabase } from '../src/seed/seedDatabase.js';
import { clearMemoryDb, startMemoryDb, stopMemoryDb } from './setup/memoryDb.js';

function collectBalls(port, query, expectedCount) {
  return new Promise((resolve, reject) => {
    const balls = [];
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws${query}`);
    const timer = setTimeout(() => {
      ws.close();
      reject(
        new Error(`Expected ${expectedCount} balls, got ${balls.map((b) => b.seq).join(',')}`),
      );
    }, 5000);

    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'ball') {
        balls.push(msg);
        if (balls.length === expectedCount) {
          clearTimeout(timer);
          ws.close();
          resolve(balls);
        }
      }
    });
    ws.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

describe('WebSocket reconnect replay and dedupe (T14)', () => {
  beforeAll(async () => {
    await startMemoryDb();
    await Promise.all([Match.init(), Ball.init(), Innings.init()]);
  });

  afterEach(async () => {
    await clearMemoryDb();
  });

  afterAll(async () => {
    await stopMemoryDb();
  });

  it('dedupes buffered live balls already sent during DB replay', () => {
    const sent = [];
    const sentSeqs = new Set([3, 4, 5]);
    const buffer = [
      { type: 'ball', seq: 4 },
      { type: 'ball', seq: 5 },
      { type: 'scoreboard', seq: 5 },
      { type: 'ball', seq: 6 },
      { type: 'ball', seq: 6 },
    ];

    flushBufferedMessages(buffer, sentSeqs, (msg) => sent.push(msg));

    expect(sent).toEqual([
      { type: 'scoreboard', seq: 5 },
      { type: 'ball', seq: 6 },
    ]);
  });

  it('replays missed balls in order before live balls with zero gaps or duplicates', async () => {
    await seedDatabase();
    const demo = await Match.findOne({ slug: 'demo' });

    for (let i = 0; i < 5; i += 1) {
      await writeBallAtomic(demo._id, {
        legal: true,
        runs: i % 4,
        extras: 0,
        extraType: 'none',
        wicket: false,
        batter: { id: 'p1', name: 'Rohit Sharma' },
        bowler: { id: 'b1', name: 'Mitchell Starc' },
      });
    }

    const eventBus = createInMemoryEventBus();
    const server = http.createServer();
    let releaseReplay;
    const replayGate = new Promise((resolve) => {
      releaseReplay = resolve;
    });

    const onConnectReplay = createReplayHandler({
      async fetchBalls(matchId, since) {
        const { getBallsSince } = await import('../src/modules/balls/ballWriter.js');
        const rows = await getBallsSince(matchId, since);
        await replayGate;
        return rows;
      },
    });

    const hub = createWsHub({ server, eventBus, onConnectReplay });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;

    const clientPromise = collectBalls(port, '?matchId=demo&since=2', 4);
    await new Promise((resolve) => setTimeout(resolve, 60));

    // Simulate overlapping live deliveries arriving while DB replay is still in flight.
    await hub.broadcast('demo', { type: 'ball', seq: 4 });
    await hub.broadcast('demo', { type: 'ball', seq: 5 });
    await hub.broadcast('demo', { type: 'ball', seq: 6 });
    releaseReplay();

    const received = await clientPromise;
    expect(received.map((b) => b.seq)).toEqual([3, 4, 5, 6]);

    await hub.close();
    await eventBus.close();
    await new Promise((resolve) => server.close(resolve));
  });

  it('handles negative since and since > lastSeq cleanly', async () => {
    await seedDatabase();
    const demo = await Match.findOne({ slug: 'demo' });
    await writeBallAtomic(demo._id, {
      legal: true,
      runs: 4,
      extras: 0,
      extraType: 'none',
      wicket: false,
      batter: { id: 'p1', name: 'Rohit Sharma' },
      bowler: { id: 'b1', name: 'Mitchell Starc' },
    });

    const eventBus = createInMemoryEventBus();
    const server = http.createServer();
    const hub = createWsHub({ server, eventBus, onConnectReplay: createReplayHandler() });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;

    const negBalls = await collectBalls(port, '?matchId=demo&since=-10', 1);
    expect(negBalls.map((b) => b.seq)).toEqual([1]);

    const futurePromise = collectBalls(port, '?matchId=demo&since=99', 1);
    await new Promise((resolve) => setTimeout(resolve, 50));
    await hub.broadcast('demo', { type: 'ball', seq: 100 });
    const futureBalls = await futurePromise;
    expect(futureBalls.map((b) => b.seq)).toEqual([100]);

    await hub.close();
    await eventBus.close();
    await new Promise((resolve) => server.close(resolve));
  });
});
