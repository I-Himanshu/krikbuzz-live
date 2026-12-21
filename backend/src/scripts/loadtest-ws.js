import { WebSocket } from 'ws';

function parseArg(name, fallback) {
  const prefix = `--${name}=`;
  const hit = process.argv.find((arg) => arg.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
}

export async function runWsLoadTest({
  url = 'ws://127.0.0.1:4000/ws?matchId=demo',
  clients = 50,
  balls = 3,
  timeoutMs = 20_000,
  onAllConnected = null,
} = {}) {
  const arrivalsBySeq = new Map(); // seq -> { firstAt, times: [] }
  const seenPerClient = Array.from({ length: clients }, () => new Set());
  let duplicateCount = 0;
  let errorCount = 0;

  const sockets = [];
  let finished = false;

  const completion = new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        reject(
          new Error(
            `Load test timed out after ${timeoutMs}ms (received ${arrivalsBySeq.size}/${balls} distinct balls)`,
          ),
        );
      }
    }, timeoutMs);

    function checkDone() {
      if (finished) return;
      const doneSeqs = Array.from(arrivalsBySeq.values()).filter(
        (entry) => entry.times.length >= clients,
      );
      if (doneSeqs.length >= balls) {
        finished = true;
        clearTimeout(timer);
        resolve();
      }
    }

    const openPromises = [];
    for (let i = 0; i < clients; i += 1) {
      const ws = new WebSocket(url);
      sockets.push(ws);

      openPromises.push(
        new Promise((resOpen, rejOpen) => {
          ws.once('open', resOpen);
          ws.once('error', rejOpen);
        }),
      );

      ws.on('message', (raw) => {
        const now = Date.now();
        let msg;
        try {
          msg = JSON.parse(raw.toString());
        } catch {
          return;
        }
        if (msg.type !== 'ball' || !Number.isInteger(msg.seq)) return;

        if (seenPerClient[i].has(msg.seq)) {
          duplicateCount += 1;
          return;
        }
        seenPerClient[i].add(msg.seq);

        if (!arrivalsBySeq.has(msg.seq)) {
          arrivalsBySeq.set(msg.seq, { firstAt: now, times: [] });
        }
        arrivalsBySeq.get(msg.seq).times.push(now);
        checkDone();
      });

      ws.on('error', () => {
        errorCount += 1;
      });
    }

    Promise.all(openPromises)
      .then(() => {
        if (onAllConnected) return onAllConnected();
        return undefined;
      })
      .catch((err) => {
        if (!finished) {
          finished = true;
          clearTimeout(timer);
          reject(err);
        }
      });
  });

  try {
    await completion;
  } finally {
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
    }
  }

  const perBall = [];
  let maxLatencyMs = 0;

  for (const [seq, entry] of Array.from(arrivalsBySeq.entries()).sort((a, b) => a[0] - b[0])) {
    const spreadMs = Math.max(...entry.times) - entry.firstAt;
    const avgMs = entry.times.reduce((sum, t) => sum + (t - entry.firstAt), 0) / entry.times.length;
    if (spreadMs > maxLatencyMs) maxLatencyMs = spreadMs;
    perBall.push({
      seq,
      received: entry.times.length,
      maxSpreadMs: spreadMs,
      avgSpreadMs: Math.round(avgMs * 100) / 100,
    });
  }

  return {
    url,
    clients,
    ballsObserved: perBall.length,
    duplicateCount,
    errorCount,
    maxLatencyMs,
    passed:
      errorCount === 0 && duplicateCount === 0 && maxLatencyMs <= 1000 && perBall.length >= balls,
    perBall,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const url = parseArg('url', process.env.WS_URL || 'ws://127.0.0.1:4000/ws?matchId=demo');
  const clients = Number(parseArg('clients', process.env.CLIENTS || 50));
  const balls = Number(parseArg('balls', process.env.BALLS || 3));

  runWsLoadTest({ url, clients, balls })
    .then((report) => {
      console.log(JSON.stringify(report, null, 2));
      process.exit(report.passed ? 0 : 1);
    })
    .catch((err) => {
      console.error('Load test failed:', err.message);
      process.exit(1);
    });
}
