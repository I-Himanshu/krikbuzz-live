import { Router } from 'express';
import { asyncHandler } from '../../utils/AppError.js';
import { Player, Team, Tournament } from '../models.js';

export function createCatalogueRouter() {
  const router = Router();

  router.get(
    '/tournaments',
    asyncHandler(async (req, res) => {
      const filter = {};
      if (req.query.format) filter.format = req.query.format;
      const items = await Tournament.find(filter).sort({ category: 1, name: 1 }).lean();
      res.json({ tournaments: items });
    }),
  );

  router.get(
    '/teams',
    asyncHandler(async (req, res) => {
      const filter = {};
      if (req.query.category) filter.category = req.query.category;
      const items = await Team.find(filter).sort({ category: 1, name: 1 }).lean();
      res.json({ teams: items });
    }),
  );

  router.get(
    '/players',
    asyncHandler(async (req, res) => {
      const filter = {};
      if (req.query.team) filter.teamCode = req.query.team.toString().toUpperCase();
      if (req.query.role) filter.role = req.query.role;
      const items = await Player.find(filter).sort({ teamCode: 1, name: 1 }).lean();
      res.json({ players: items });
    }),
  );

  return router;
}
