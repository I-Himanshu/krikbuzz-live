import { AppError } from '../../utils/AppError.js';
import { Match } from '../matches/match.model.js';
import { Ball } from './ball.model.js';
import { Innings } from './innings.model.js';
import { applyBallToScoreboard } from './scoreboard.js';

export function serializeBall(ballDoc) {
  const b = ballDoc.toObject ? ballDoc.toObject() : ballDoc;
  return {
    id: b._id.toString(),
    matchId: b.matchId.toString(),
    seq: b.seq,
    loopNumber: b.loopNumber ?? 0,
    innings: b.innings,
    over: b.over,
    ballInOver: b.ballInOver,
    legal: b.legal,
    batter: b.batter,
    bowler: b.bowler,
    runs: b.runs,
    extras: b.extras,
    extraType: b.extraType,
    totalRuns: b.totalRuns,
    wicket: b.wicket,
    wicketType: b.wicketType,
    dismissedBatter: b.dismissedBatter,
    isFreeHit: b.isFreeHit,
    phase: b.phase,
    totals: b.totals,
    createdAt: b.createdAt,
  };
}

export async function writeBallAtomic(matchId, delivery, options = {}) {
  // Atomic counter increment guarantees strictly increasing, unique per-match seq.
  const match = await Match.findOneAndUpdate(
    { _id: matchId },
    { $inc: { lastSeq: 1 } },
    { returnDocument: 'after' },
  );

  if (!match) {
    throw new AppError(404, 'Match not found', 'MATCH_NOT_FOUND');
  }

  const seq = match.lastSeq;
  const loopNumber = delivery.loopNumber ?? match.demoLoopCount ?? 0;
  const inningsNumber = delivery.innings ?? match.currentInnings ?? 1;
  const totalRuns = (delivery.runs || 0) + (delivery.extras || 0);

  const currentScoreboard =
    options.scoreboard || match.scoreboard?.toObject?.() || match.scoreboard || {};
  const { totals, scoreboard } = applyBallToScoreboard(
    currentScoreboard,
    { ...delivery, totalRuns },
    { oversPerInnings: match.oversPerInnings || 20 },
  );

  const legalBefore = currentScoreboard.legalBalls || 0;
  const over = delivery.over ?? Math.floor(legalBefore / 6);
  const ballInOver =
    delivery.ballInOver ?? (delivery.legal ? (legalBefore % 6) + 1 : legalBefore % 6);

  const ball = await Ball.create({
    matchId: match._id,
    seq,
    loopNumber,
    innings: inningsNumber,
    over,
    ballInOver,
    legal: Boolean(delivery.legal),
    batter: delivery.batter,
    bowler: delivery.bowler,
    runs: delivery.runs || 0,
    extras: delivery.extras || 0,
    extraType: delivery.extraType || 'none',
    totalRuns,
    wicket: Boolean(delivery.wicket),
    wicketType: delivery.wicketType || 'none',
    dismissedBatter: delivery.dismissedBatter || null,
    isFreeHit: Boolean(delivery.isFreeHit),
    phase: delivery.phase || match.simState?.phase || 'middle',
    totals,
  });

  const extraInc = { total: delivery.extras || 0 };
  if (delivery.extraType === 'wide') extraInc.wides = delivery.extras || 1;
  if (delivery.extraType === 'noball') extraInc.noBalls = delivery.extras || 1;
  if (delivery.extraType === 'bye') extraInc.byes = delivery.extras || 0;
  if (delivery.extraType === 'legbye') extraInc.legByes = delivery.extras || 0;

  const updateMatch = {
    $set: {
      scoreboard,
      ...(options.simStatePatch
        ? Object.fromEntries(
            Object.entries(options.simStatePatch).map(([k, v]) => [`simState.${k}`, v]),
          )
        : {}),
      ...(options.matchPatch || {}),
    },
  };

  await Promise.all([
    Match.updateOne({ _id: match._id }, updateMatch),
    Innings.findOneAndUpdate(
      { matchId: match._id, loopNumber, inningsNumber },
      {
        $setOnInsert: {
          battingTeamCode: scoreboard.battingTeamCode || match.simState?.battingTeamCode || '',
          bowlingTeamCode: scoreboard.bowlingTeamCode || match.simState?.bowlingTeamCode || '',
          target: scoreboard.target ?? null,
        },
        $set: {
          runs: totals.runs,
          wickets: totals.wickets,
          legalBalls: totals.legalBalls,
        },
        $inc: {
          'extras.total': extraInc.total,
          ...(extraInc.wides ? { 'extras.wides': extraInc.wides } : {}),
          ...(extraInc.noBalls ? { 'extras.noBalls': extraInc.noBalls } : {}),
          ...(extraInc.byes ? { 'extras.byes': extraInc.byes } : {}),
          ...(extraInc.legByes ? { 'extras.legByes': extraInc.legByes } : {}),
        },
      },
      { upsert: true, returnDocument: 'after' },
    ),
  ]);

  return {
    ball: serializeBall(ball),
    scoreboard,
    totals,
    seq,
  };
}

export async function getBallsSince(matchId, sinceSeq = 0) {
  const safeSince = Number.isFinite(Number(sinceSeq))
    ? Math.max(0, Math.floor(Number(sinceSeq)))
    : 0;
  const docs = await Ball.find({ matchId, seq: { $gt: safeSince } })
    .sort({ seq: 1 })
    .lean();
  return docs.map(serializeBall);
}
