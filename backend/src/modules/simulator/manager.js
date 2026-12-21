import crypto from 'node:crypto';
import { Ball, Innings, Match } from '../models.js';
import { writeBallAtomic } from '../balls/ballWriter.js';
import { createEmptyScoreboard } from '../balls/scoreboard.js';
import { resolveMatch } from '../matches/matchLookup.js';
import { createInMemoryEventBus } from '../realtime/eventBus.js';
import {
  advanceMatchState,
  findTeamByCode,
  getPlayerKey,
  pickDeliveryOutcome,
  resolveCurrentParticipants,
} from './engine.js';
import { createInProcessLock } from './lock.js';

const DEMO_PRUNE_KEEP_LOOPS = 3;

export function createSimulatorManager({
  eventBus = createInMemoryEventBus(),
  lock = createInProcessLock(),
  logger = null,
  rng = Math.random,
  onBallWritten = null,
  onOverCompleted = null,
  onInningsEnded = null,
} = {}) {
  const ownerId = crypto.randomUUID();
  const timers = new Map();
  const inFlight = new Set();

  function channelFor(matchId) {
    return `match:${matchId}`;
  }

  async function publishMatchEvent(match, message) {
    await eventBus.publish(channelFor(match._id.toString()), message);
    if (match.slug) {
      await eventBus.publish(channelFor(match.slug), message);
    }
  }

  function buildInningsStartState(
    match,
    battingTeam,
    bowlingTeam,
    target = null,
    inningsTotals = [],
  ) {
    const batXI = battingTeam.playingXI || [];
    const bowlXI = bowlingTeam.playingXI || [];
    const striker = batXI[0] || { name: 'Batter 1' };
    const nonStriker = batXI[1] || batXI[0] || { name: 'Batter 2' };
    const bowler = bowlXI[bowlXI.length - 1] || { name: 'Bowler 1' };

    return {
      scoreboard: createEmptyScoreboard({
        battingTeamCode: battingTeam.code,
        bowlingTeamCode: bowlingTeam.code,
        target,
        inningsTotals,
      }),
      simStatePatch: {
        battingTeamCode: battingTeam.code,
        bowlingTeamCode: bowlingTeam.code,
        strikerId: getPlayerKey(striker),
        nonStrikerId: getPlayerKey(nonStriker),
        bowlerId: getPlayerKey(bowler),
        nextBatterIndex: Math.min(2, batXI.length),
        bowlerIndex: Math.max(0, bowlXI.length - 1),
        freeHit: false,
        phase: 'powerplay',
        forcedAction: null,
        result: '',
      },
    };
  }

  async function pruneOldDemoLoops(matchId, currentLoop) {
    const minKeepLoop = currentLoop - DEMO_PRUNE_KEEP_LOOPS;
    if (minKeepLoop <= 0) return;
    await Promise.all([
      Ball.deleteMany({ matchId, loopNumber: { $lt: minKeepLoop } }),
      Innings.deleteMany({ matchId, loopNumber: { $lt: minKeepLoop } }),
    ]);
  }

  async function transitionInningsOrRollover(match, totals, resultText) {
    const inningsTotals = [
      ...(match.scoreboard?.inningsTotals || []),
      {
        innings: match.currentInnings,
        teamCode: match.scoreboard?.battingTeamCode || match.simState?.battingTeamCode,
        runs: totals.runs,
        wickets: totals.wickets,
        overs: totals.overs,
      },
    ];

    const isDemo = Boolean(match.isDemo);
    const isFinalInnings = (match.currentInnings || 1) >= 2;
    const targetChased = totals.target !== null && totals.runs >= totals.target;
    const shouldEndMatch = isFinalInnings || targetChased;

    await Innings.updateOne(
      {
        matchId: match._id,
        loopNumber: match.demoLoopCount || 0,
        inningsNumber: match.currentInnings || 1,
      },
      { $set: { status: 'completed' } },
    );

    if (!shouldEndMatch) {
      // Switch to second innings.
      const prevBatting = findTeamByCode(
        match,
        match.simState?.battingTeamCode || match.teams.home.code,
      );
      const prevBowling = findTeamByCode(
        match,
        match.simState?.bowlingTeamCode || match.teams.away.code,
      );
      const nextTarget = totals.runs + 1;
      const start = buildInningsStartState(
        match,
        prevBowling,
        prevBatting,
        nextTarget,
        inningsTotals,
      );

      await Match.updateOne(
        { _id: match._id },
        {
          $set: {
            currentInnings: (match.currentInnings || 1) + 1,
            scoreboard: start.scoreboard,
            ...Object.fromEntries(
              Object.entries(start.simStatePatch).map(([k, v]) => [`simState.${k}`, v]),
            ),
          },
        },
      );
      return { looped: false, ended: false };
    }

    if (isDemo) {
      // Demo match loops forever while keeping lastSeq monotonically increasing.
      const nextLoop = (match.demoLoopCount || 0) + 1;
      const start = buildInningsStartState(match, match.teams.home, match.teams.away, null, []);

      await Match.updateOne(
        { _id: match._id },
        {
          $set: {
            status: 'live',
            currentInnings: 1,
            demoLoopCount: nextLoop,
            scoreboard: start.scoreboard,
            ...Object.fromEntries(
              Object.entries({ ...start.simStatePatch, running: true }).map(([k, v]) => [
                `simState.${k}`,
                v,
              ]),
            ),
          },
        },
      );

      pruneOldDemoLoops(match._id, nextLoop).catch((err) => {
        logger?.warn?.({ err }, 'Demo loop prune failed');
      });

      return { looped: true, ended: false, nextLoop };
    }

    // Standard match completes and stops its simulator loop.
    await Match.updateOne(
      { _id: match._id },
      {
        $set: {
          status: 'completed',
          completedAt: new Date(),
          'simState.running': false,
          'simState.result': resultText || 'Match completed',
          'scoreboard.inningsTotals': inningsTotals,
        },
      },
    );
    await stopLoop(match._id.toString());
    return { looped: false, ended: true };
  }

  async function tickMatch(matchId) {
    const key = matchId.toString();
    if (inFlight.has(key)) return null;
    inFlight.add(key);

    try {
      const match = await Match.findById(matchId);
      if (!match) return null;
      if (!match.isDemo && (match.status !== 'live' || !match.simState?.running)) {
        return null;
      }

      const { batter, bowler } = resolveCurrentParticipants(match);
      const forcedAction = match.simState?.forcedAction || null;
      const delivery = pickDeliveryOutcome({ match, batter, bowler, forcedAction, rng });
      const preliminaryTotals = {
        runs: (match.scoreboard?.runs || 0) + delivery.runs + delivery.extras,
        wickets: (match.scoreboard?.wickets || 0) + (delivery.wicket ? 1 : 0),
        legalBalls: (match.scoreboard?.legalBalls || 0) + (delivery.legal ? 1 : 0),
        target: match.scoreboard?.target ?? null,
      };
      const progression = advanceMatchState(match, delivery, preliminaryTotals);

      // Fixed pipeline step 1-2: write ball and scoreboard atomically first.
      const written = await writeBallAtomic(
        match._id,
        { ...delivery, batter, bowler },
        { simStatePatch: progression.simStatePatch },
      );

      // Fixed pipeline step 3-4: publish immediately (broadcast subscribers fan out).
      const ballMessage = {
        type: 'ball',
        seq: written.seq,
        matchId: match._id.toString(),
        slug: match.slug,
        ball: written.ball,
      };
      const scoreboardMessage = {
        type: 'scoreboard',
        seq: written.seq,
        matchId: match._id.toString(),
        slug: match.slug,
        scoreboard: written.scoreboard,
      };
      await publishMatchEvent(match, ballMessage);
      await publishMatchEvent(match, scoreboardMessage);

      // Fixed pipeline step 5: async non-blocking hooks (AI, scoring, summary, push).
      if (onBallWritten) {
        Promise.resolve(
          onBallWritten({ match, ball: written.ball, scoreboard: written.scoreboard }),
        ).catch((err) => logger?.warn?.({ err }, 'onBallWritten hook failed'));
      }
      if (progression.overCompleted && onOverCompleted) {
        Promise.resolve(
          onOverCompleted({
            matchId: match._id,
            slug: match.slug,
            innings: match.currentInnings || 1,
            over: progression.completedOver,
          }),
        ).catch((err) => logger?.warn?.({ err }, 'onOverCompleted hook failed'));
      }

      let transition = { looped: false, ended: false };
      if (progression.inningsEnded) {
        const finishedInnings = match.currentInnings || 1;
        const finishedLoop = match.demoLoopCount || 0;
        transition = await transitionInningsOrRollover(match, written.totals, progression.result);
        if (onInningsEnded) {
          Promise.resolve(
            onInningsEnded({
              matchId: match._id,
              slug: match.slug,
              innings: finishedInnings,
              loopNumber: finishedLoop,
            }),
          ).catch((err) => logger?.warn?.({ err }, 'onInningsEnded hook failed'));
        }
      }

      return { ...written, progression, transition };
    } finally {
      inFlight.delete(key);
    }
  }

  function scheduleLoop(matchId, intervalMs) {
    const key = matchId.toString();
    const existing = timers.get(key);
    if (existing) clearInterval(existing);

    const safeInterval = Math.max(250, Math.min(30_000, Number(intervalMs) || 2500));
    const timer = setInterval(() => {
      tickMatch(key).catch((err) => {
        logger?.error?.({ err, matchId: key }, 'Simulator tick error');
      });
    }, safeInterval);
    timers.set(key, timer);
  }

  async function stopLoop(matchId) {
    const key = matchId.toString();
    const timer = timers.get(key);
    if (timer) {
      clearInterval(timer);
      timers.delete(key);
    }
    await lock.release(key, ownerId);
  }

  async function startMatch(idOrSlug, options = {}) {
    const match = await resolveMatch(idOrSlug);
    const key = match._id.toString();
    const acquired = await lock.acquire(key, ownerId);
    if (!acquired) {
      return { started: false, reason: 'locked', match };
    }

    const intervalMs = options.intervalMs ?? match.simState?.intervalMs ?? 2500;
    const updated = await Match.findByIdAndUpdate(
      match._id,
      {
        $set: {
          status: 'live',
          startedAt: match.startedAt || new Date(),
          'simState.running': true,
          'simState.intervalMs': intervalMs,
        },
      },
      { returnDocument: 'after' },
    );

    if (options.autoLoop !== false) {
      scheduleLoop(key, intervalMs);
    }

    return { started: true, match: updated };
  }

  async function pauseMatch(idOrSlug) {
    const match = await resolveMatch(idOrSlug);
    await stopLoop(match._id);
    const updated = await Match.findByIdAndUpdate(
      match._id,
      { $set: { status: 'paused', 'simState.running': false } },
      { returnDocument: 'after' },
    );
    return updated;
  }

  async function setSpeed(idOrSlug, intervalMs) {
    const match = await resolveMatch(idOrSlug);
    const safeInterval = Math.max(250, Math.min(30_000, Number(intervalMs) || 2500));
    const updated = await Match.findByIdAndUpdate(
      match._id,
      { $set: { 'simState.intervalMs': safeInterval } },
      { returnDocument: 'after' },
    );
    if (timers.has(match._id.toString())) {
      scheduleLoop(match._id, safeInterval);
    }
    return updated;
  }

  async function forceAction(idOrSlug, action) {
    const match = await resolveMatch(idOrSlug);
    const updated = await Match.findByIdAndUpdate(
      match._id,
      { $set: { 'simState.forcedAction': action } },
      { returnDocument: 'after' },
    );
    return updated;
  }

  async function changeInnings(idOrSlug) {
    const match = await resolveMatch(idOrSlug);
    await transitionInningsOrRollover(
      match,
      match.scoreboard || { runs: 0, wickets: 0, legalBalls: 0, overs: '0.0', target: null },
      'Innings changed by admin',
    );
    return Match.findById(match._id);
  }

  async function resetMatch(idOrSlug) {
    const match = await resolveMatch(idOrSlug);
    const start = buildInningsStartState(match, match.teams.home, match.teams.away, null, []);

    if (!match.isDemo) {
      await Promise.all([
        Ball.deleteMany({ matchId: match._id }),
        Innings.deleteMany({ matchId: match._id }),
      ]);
    }

    const patch = {
      currentInnings: 1,
      status: match.isDemo ? 'live' : 'scheduled',
      scoreboard: start.scoreboard,
      ...(match.isDemo ? { demoLoopCount: (match.demoLoopCount || 0) + 1 } : { lastSeq: 0 }),
      ...Object.fromEntries(
        Object.entries({ ...start.simStatePatch, running: Boolean(match.isDemo) }).map(([k, v]) => [
          `simState.${k}`,
          v,
        ]),
      ),
    };

    if (!match.isDemo) {
      await stopLoop(match._id);
    }
    return Match.findByIdAndUpdate(match._id, { $set: patch }, { returnDocument: 'after' });
  }

  async function editState(idOrSlug, statePatch) {
    const match = await resolveMatch(idOrSlug);
    const setOps = {};
    if (statePatch.runs !== undefined) setOps['scoreboard.runs'] = statePatch.runs;
    if (statePatch.wickets !== undefined) setOps['scoreboard.wickets'] = statePatch.wickets;
    if (statePatch.target !== undefined) setOps['scoreboard.target'] = statePatch.target;
    if (statePatch.pitch !== undefined) setOps.pitch = statePatch.pitch;
    if (statePatch.phase !== undefined) setOps['simState.phase'] = statePatch.phase;

    return Match.findByIdAndUpdate(match._id, { $set: setOps }, { returnDocument: 'after' });
  }

  async function resumeRunningMatches() {
    const liveMatches = await Match.find({
      $or: [{ isDemo: true }, { status: 'live', 'simState.running': true }],
    });
    for (const m of liveMatches) {
      await startMatch(m._id.toString());
    }
    return liveMatches.length;
  }

  async function stopAll() {
    const ids = Array.from(timers.keys());
    for (const id of ids) {
      await stopLoop(id);
    }
  }

  return {
    startMatch,
    pauseMatch,
    setSpeed,
    forceAction,
    changeInnings,
    resetMatch,
    editState,
    tickMatch,
    resumeRunningMatches,
    stopAll,
    isRunning: (matchId) => timers.has(matchId.toString()),
    eventBus,
    lock,
  };
}
