import { Router } from 'express';
import { asyncHandler } from '../../utils/AppError.js';
import { getBallsSince } from '../balls/ballWriter.js';
import { Innings, Match } from '../models.js';
import { resolveMatch } from './matchLookup.js';

function summarizeMatch(match) {
  return {
    id: match._id.toString(),
    slug: match.slug,
    title: match.title,
    format: match.format,
    tournamentCode: match.tournamentCode,
    tournamentName: match.tournamentName,
    venue: match.venue,
    pitch: match.pitch,
    oversPerInnings: match.oversPerInnings,
    status: match.status,
    isDemo: match.isDemo,
    isSimulated: match.isSimulated,
    currentInnings: match.currentInnings,
    lastSeq: match.lastSeq,
    demoLoopCount: match.demoLoopCount,
    teams: {
      home: {
        code: match.teams.home.code,
        name: match.teams.home.name,
        shortName: match.teams.home.shortName,
      },
      away: {
        code: match.teams.away.code,
        name: match.teams.away.name,
        shortName: match.teams.away.shortName,
      },
    },
    scoreboard: {
      battingTeamCode: match.scoreboard?.battingTeamCode || '',
      bowlingTeamCode: match.scoreboard?.bowlingTeamCode || '',
      runs: match.scoreboard?.runs || 0,
      wickets: match.scoreboard?.wickets || 0,
      legalBalls: match.scoreboard?.legalBalls || 0,
      overs: match.scoreboard?.overs || '0.0',
      runRate: match.scoreboard?.runRate || 0,
      target: match.scoreboard?.target ?? null,
      requiredRate: match.scoreboard?.requiredRate ?? null,
    },
    result: match.simState?.result || '',
    archivedAt: match.archivedAt || null,
    startedAt: match.startedAt || null,
    completedAt: match.completedAt || null,
  };
}

export function createMatchesRouter() {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const filter = {};
      if (req.query.status) {
        filter.status = req.query.status;
      } else {
        // Active match queries exclude archived matches (P7).
        filter.status = { $ne: 'archived' };
      }
      if (req.query.format) filter.format = req.query.format;
      if (req.query.tournament)
        filter.tournamentCode = req.query.tournament.toString().toUpperCase();

      const matches = await Match.find(filter).sort({ isDemo: -1, updatedAt: -1 }).lean();
      res.json(matches.map(summarizeMatch));
    }),
  );

  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      const match = await resolveMatch(req.params.id);
      res.json({
        ...summarizeMatch(match),
        toss: match.toss,
        simState: {
          running: match.simState?.running || false,
          intervalMs: match.simState?.intervalMs || 2500,
          phase: match.simState?.phase || 'powerplay',
          strikerId: match.simState?.strikerId || '',
          nonStrikerId: match.simState?.nonStrikerId || '',
          bowlerId: match.simState?.bowlerId || '',
          freeHit: Boolean(match.simState?.freeHit),
          result: match.simState?.result || '',
        },
        playingXI: {
          home: match.teams.home.playingXI,
          away: match.teams.away.playingXI,
        },
        scoreboard: match.scoreboard,
      });
    }),
  );

  router.get(
    '/:id/balls',
    asyncHandler(async (req, res) => {
      const match = await resolveMatch(req.params.id);
      const since = req.query.since ?? 0;
      const balls = await getBallsSince(match._id, since);
      res.json({ balls });
    }),
  );

  router.get(
    '/:id/scorecard',
    asyncHandler(async (req, res) => {
      const match = await resolveMatch(req.params.id);
      const innings = await Innings.find({
        matchId: match._id,
        loopNumber: match.demoLoopCount || 0,
      })
        .sort({ inningsNumber: 1 })
        .lean();

      res.json({
        matchId: match._id.toString(),
        slug: match.slug,
        status: match.status,
        isSimulated: match.isSimulated,
        lastSeq: match.lastSeq,
        scoreboard: match.scoreboard,
        innings,
      });
    }),
  );

  return router;
}
