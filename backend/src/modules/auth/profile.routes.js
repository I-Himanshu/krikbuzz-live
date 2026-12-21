import { Router } from 'express';
import { z } from 'zod';
import { createRequireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError, asyncHandler } from '../../utils/AppError.js';
import { User } from './user.model.js';

const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9_]{3,24}$/, 'Username must be 3-24 chars: letters, numbers, underscore')
      .optional(),
    displayName: z.string().trim().min(1).max(60).optional(),
    avatar: z.string().trim().max(300).optional(),
    favouriteTeam: z.string().trim().max(20).optional(),
    country: z.string().trim().max(60).optional(),
    timezone: z.string().trim().min(2).max(60).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one profile field is required',
  });

export function createProfileRouter(env) {
  const router = Router();
  const requireAuth = createRequireAuth(env);

  router.get('/', requireAuth, (req, res) => {
    res.json({ user: req.user.toPublicJSON() });
  });

  router.patch(
    '/',
    requireAuth,
    validate({ body: updateProfileSchema }),
    asyncHandler(async (req, res) => {
      if (req.body.username) {
        const existing = await User.findOne({
          username: req.body.username,
          _id: { $ne: req.user._id },
        });
        if (existing) {
          throw new AppError(409, 'Username is already taken', 'USERNAME_TAKEN');
        }
      }

      const updated = await User.findByIdAndUpdate(
        req.user._id,
        { $set: req.body },
        { returnDocument: 'after', runValidators: true },
      );

      res.json({ user: updated.toPublicJSON() });
    }),
  );

  return router;
}
