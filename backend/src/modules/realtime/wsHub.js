import { WebSocket, WebSocketServer } from 'ws';
import { createInMemoryEventBus } from './eventBus.js';

export function createWsHub({
  server,
  eventBus = createInMemoryEventBus(),
  heartbeatIntervalMs = 20_000,
  onConnectReplay = null,
  logger = null,
}) {
  const wss = new WebSocketServer({ server, path: '/ws' });
  const rooms = new Map(); // roomKey -> Set<clientState>
  const busUnsubs = new Map(); // roomKey -> unsubscribe fn

  function safeSend(socket, serialized) {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(serialized);
    }
  }

  function broadcastPresence(roomKey) {
    const clients = rooms.get(roomKey);
    const count = clients ? clients.size : 0;
    const payload = JSON.stringify({ type: 'presence', matchId: roomKey, viewers: count });
    if (!clients) return;
    for (const client of clients) {
      safeSend(client.socket, payload);
    }
  }

  async function ensureBusSubscription(roomKey) {
    if (busUnsubs.has(roomKey)) return;
    const unsub = await eventBus.subscribe(`match:${roomKey}`, (message) => {
      const clients = rooms.get(roomKey);
      if (!clients || clients.size === 0) return;

      // Serialize once per fan-out rather than once per client socket.
      const serialized = JSON.stringify(message);
      for (const client of clients) {
        if (client.buffering) {
          client.buffer.push(message);
        } else {
          safeSend(client.socket, serialized);
        }
      }
    });
    busUnsubs.set(roomKey, unsub);
  }

  function removeClient(roomKey, client) {
    const clients = rooms.get(roomKey);
    if (!clients) return;
    clients.delete(client);
    if (clients.size === 0) {
      rooms.delete(roomKey);
      const unsub = busUnsubs.get(roomKey);
      if (unsub) {
        unsub();
        busUnsubs.delete(roomKey);
      }
    } else {
      broadcastPresence(roomKey);
    }
  }

  wss.on('connection', async (socket, req) => {
    const url = new URL(req.url || '/ws', 'http://localhost');
    const matchId = (url.searchParams.get('matchId') || '').trim();
    const rawSince = url.searchParams.get('since');
    const hasSince = rawSince !== null && rawSince !== '';
    const parsedSince = hasSince ? Number(rawSince) : null;

    if (!matchId) {
      socket.close(1008, 'matchId query parameter is required');
      return;
    }

    const client = {
      socket,
      matchId,
      isAlive: true,
      buffering: Boolean(onConnectReplay && hasSince),
      buffer: [],
    };

    socket.on('pong', () => {
      client.isAlive = true;
    });

    if (!rooms.has(matchId)) {
      rooms.set(matchId, new Set());
    }
    rooms.get(matchId).add(client);
    await ensureBusSubscription(matchId);

    socket.on('close', () => removeClient(matchId, client));
    socket.on('error', (err) => {
      logger?.warn?.({ err, matchId }, 'WebSocket client error');
      removeClient(matchId, client);
    });

    if (client.buffering && onConnectReplay) {
      try {
        await onConnectReplay({
          matchId,
          since: Number.isFinite(parsedSince) ? parsedSince : 0,
          client,
          send: (msg) => safeSend(socket, JSON.stringify(msg)),
        });
      } catch (err) {
        logger?.error?.({ err, matchId }, 'WebSocket replay failed');
      } finally {
        client.buffering = false;
        client.buffer.length = 0;
      }
    }

    broadcastPresence(matchId);
  });

  const heartbeat = setInterval(() => {
    for (const clients of rooms.values()) {
      for (const client of clients) {
        if (!client.isAlive) {
          client.socket.terminate();
          continue;
        }
        client.isAlive = false;
        client.socket.ping();
      }
    }
  }, heartbeatIntervalMs);
  heartbeat.unref?.();

  return {
    wss,
    getRoomSize: (matchId) => rooms.get(matchId)?.size || 0,
    async broadcast(matchId, message) {
      await eventBus.publish(`match:${matchId}`, message);
    },
    async close() {
      clearInterval(heartbeat);
      for (const unsub of busUnsubs.values()) {
        unsub();
      }
      busUnsubs.clear();
      for (const clients of rooms.values()) {
        for (const client of clients) {
          client.socket.terminate();
        }
      }
      rooms.clear();
      await new Promise((resolve) => wss.close(resolve));
    },
  };
}
