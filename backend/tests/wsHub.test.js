import http from 'node:http';
import { WebSocket } from 'ws';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createInMemoryEventBus } from '../src/modules/realtime/eventBus.js';
import { createWsHub } from '../src/modules/realtime/wsHub.js';

function waitForMessage(ws, predicate) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for WS message')), 5000);
    const handler = (data) => {
      const msg = JSON.parse(data.toString());
      if (predicate(msg)) {
        clearTimeout(timer);
        ws.off('message', handler);
        resolve(msg);
      }
    };
    ws.on('message', handler);
  });
}

function connectSocket(port, query) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws${query}`);
    ws.once('open', () => resolve(ws));
    ws.once('error', reject);
  });
}

describe('WebSocket hub: rooms, broadcast, heartbeat (T13)', () => {
  let server;
  let port;
  let hub;
  let eventBus;

  beforeAll(async () => {
    eventBus = createInMemoryEventBus();
    server = http.createServer();
    hub = createWsHub({ server, eventBus, heartbeatIntervalMs: 5000 });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    port = server.address().port;
  });

  afterAll(async () => {
    await hub.close();
    await eventBus.close();
    await new Promise((resolve) => server.close(resolve));
  });

  it('isolates rooms by matchId and delivers ball messages with type and seq', async () => {
    const demoClient = await connectSocket(port, '?matchId=demo');
    const otherClient = await connectSocket(port, '?matchId=other-match');

    const demoBallPromise = waitForMessage(demoClient, (m) => m.type === 'ball');
    let otherReceivedBall = false;
    otherClient.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'ball') otherReceivedBall = true;
    });

    await hub.broadcast('demo', { type: 'ball', seq: 42, matchId: 'demo', runs: 6 });

    const received = await demoBallPromise;
    expect(received).toMatchObject({ type: 'ball', seq: 42, runs: 6 });
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(otherReceivedBall).toBe(false);

    demoClient.close();
    otherClient.close();
  });

  it('rejects connections without matchId query parameter', async () => {
    const closeEvent = await new Promise((resolve) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
      ws.on('close', (code) => resolve(code));
    });
    expect(closeEvent).toBe(1008);
  });

  it('tracks presence count as clients join and leave', async () => {
    const c1 = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=room-presence`);
    const p1Promise = waitForMessage(c1, (m) => m.type === 'presence' && m.viewers === 1);
    await new Promise((resolve) => c1.once('open', resolve));
    expect((await p1Promise).viewers).toBe(1);

    const p2Promise = waitForMessage(c1, (m) => m.type === 'presence' && m.viewers === 2);
    const c2 = await connectSocket(port, '?matchId=room-presence');
    expect((await p2Promise).viewers).toBe(2);

    c1.close();
    c2.close();
  });
});
