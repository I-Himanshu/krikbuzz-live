import { Router } from 'express';
import { z } from 'zod';
import { createRequireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/AppError.js';
import { listUserPredictions, upsertPrediction } from './predictions.service.js';

const predictionSchema = z.object({
  innings: z.coerce.number().int().min(1).max(4),
  over: z.coerce.number().int().min(0),
  bucket: z.enum(['0-5', '6-10', '11+']),
});

export function createPredictionsRouter(env) {
  const router = Router();
  const requireAuth = createRequireAuth(env);

  router.post(
    '/:id/predictions',
    requireAuth,
    validate({ body: predictionSchema }),
    asyncHandler(async (req, res) => {
      const prediction = await upsertPrediction({
        matchIdOrSlug: req.params.id,
        userId: req.user._id,
        innings: req.body.innings,
        over: req.body.over,
        bucket: req.body.bucket,
      });
      res.status(200).json(prediction);
    }),
  );

  router.get(
    '/:id/predictions/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const predictions = await listUserPredictions(req.params.id, req.user._id);
      res.json({ predictions });
    }),
  );

  return router;
}
