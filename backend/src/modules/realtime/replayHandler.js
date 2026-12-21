import { getBallsSince } from '../balls/ballWriter.js';
import { resolveMatch } from '../matches/matchLookup.js';

export function flushBufferedMessages(buffer, sentBallSeqs, send) {
  for (const msg of buffer) {
    if (msg?.type === 'ball' && Number.isInteger(msg.seq)) {
      if (sentBallSeqs.has(msg.seq)) {
        continue;
      }
      sentBallSeqs.add(msg.seq);
    }
    send(msg);
  }
}

export function createReplayHandler({
  fetchBalls = getBallsSince,
  lookupMatch = resolveMatch,
} = {}) {
  return async function onConnectReplay({ matchId, since, client, send }) {
    const match = await lookupMatch(matchId);
    const replayedBalls = await fetchBalls(match._id, since);
    const sentBallSeqs = new Set();

    for (const ball of replayedBalls) {
      sentBallSeqs.add(ball.seq);
      send({
        type: 'ball',
        seq: ball.seq,
        matchId: match._id.toString(),
        slug: match.slug,
        ball,
      });
    }

    // Drain messages buffered while the DB replay query ran, dropping any duplicate ball seq.
    flushBufferedMessages(client.buffer, sentBallSeqs, send);
  };
}
