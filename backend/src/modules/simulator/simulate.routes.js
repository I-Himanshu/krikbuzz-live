import { Router } from 'express';
import { z } from 'zod';
import { createRequireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError, asyncHandler } from '../../utils/AppError.js';
import { AuditLog } from '../admin/auditLog.model.js';

const simulateSchema = z.object({
  action: z.enum([
    'start',
    'pause',
    'resume',
    'speed',
    'boundary',
    'wicket',
    'extras',
    'change_innings',
    'reset',
    'edit_state',
  ]),
  intervalMs: z.coerce.number().int().min(250).max(30_000).optional(),
  state: z
    .object({
      runs: z.coerce.number().int().min(0).optional(),
      wickets: z.coerce.number().int().min(0).max(10).optional(),
      target: z.coerce.number().int().min(1).nullable().optional(),
      pitch: z.enum(['flat', 'green', 'dusty', 'balanced']).optional(),
      phase: z.enum(['powerplay', 'middle', 'death']).optional(),
    })
    .optional(),
});

export function createSimulateRouter(env, simulatorManager) {
  const router = Router();
  const requireAuth = createRequireAuth(env);

  router.post(
    '/:id/simulate',
    requireAuth,
    requireRole('admin'),
    validate({ body: simulateSchema }),
    asyncHandler(async (req, res) => {
      if (!simulatorManager) {
        throw new AppError(503, 'Simulator manager is not configured', 'SIMULATOR_UNAVAILABLE');
      }

      const { id } = req.params;
      const { action, intervalMs, state } = req.body;
      let match;

      switch (action) {
        case 'start':
        case 'resume': {
          const result = await simulatorManager.startMatch(id, { intervalMs });
          match = result.match;
          break;
        }
        case 'pause':
          match = await simulatorManager.pauseMatch(id);
          break;
        case 'speed':
          if (intervalMs === undefined) {
            throw new AppError(400, 'intervalMs is required for speed action', 'VALIDATION_ERROR');
          }
          match = await simulatorManager.setSpeed(id, intervalMs);
          break;
        case 'boundary':
        case 'wicket':
        case 'extras':
          match = await simulatorManager.forceAction(id, action);
          break;
        case 'change_innings':
          match = await simulatorManager.changeInnings(id);
          break;
        case 'reset':
          match = await simulatorManager.resetMatch(id);
          break;
        case 'edit_state':
          if (!state || Object.keys(state).length === 0) {
            throw new AppError(400, 'state object is required for edit_state', 'VALIDATION_ERROR');
          }
          match = await simulatorManager.editState(id, state);
          break;
        default:
          throw new AppError(400, `Unsupported action: ${action}`, 'VALIDATION_ERROR');
      }

      await AuditLog.create({
        actorId: req.user._id,
        action: `simulate:${action}`,
        targetType: 'match',
        targetId: match._id.toString(),
        details: { intervalMs, state },
      });

      res.json({
        matchId: match._id.toString(),
        slug: match.slug,
        status: match.status,
        action,
        lastSeq: match.lastSeq,
        simState: match.simState,
        scoreboard: match.scoreboard,
      });
    }),
  );

  return router;
}
