import http from 'node:http';
import { describe, expect, it } from 'vitest';
import { createInMemoryEventBus } from '../src/modules/realtime/eventBus.js';
import { createWsHub } from '../src/modules/realtime/wsHub.js';
import { runWsLoadTest } from '../src/scripts/loadtest-ws.js';

describe('50-client WebSocket load test (T16)', () => {
  it('delivers every ball to 50 concurrent clients under 1s with zero duplicates', async () => {
    const eventBus = createInMemoryEventBus();
    const server = http.createServer();
    const hub = createWsHub({ server, eventBus });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;

    try {
      const report = await runWsLoadTest({
        url: `ws://127.0.0.1:${port}/ws?matchId=demo`,
        clients: 50,
        balls: 3,
        timeoutMs: 10_000,
        async onAllConnected() {
          for (const seq of [1, 2, 3]) {
            await hub.broadcast('demo', { type: 'ball', seq, matchId: 'demo', runs: seq });
            await new Promise((resolve) => setTimeout(resolve, 40));
          }
        },
      });

      expect(report.passed).toBe(true);
      expect(report.ballsObserved).toBe(3);
      expect(report.duplicateCount).toBe(0);
      expect(report.errorCount).toBe(0);
      expect(report.maxLatencyMs).toBeLessThan(1000);
    } finally {
      await hub.close();
      await eventBus.close();
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
