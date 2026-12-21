import { Router } from 'express';
import { z } from 'zod';
import { createRequireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError, asyncHandler } from '../../utils/AppError.js';
import { AuditLog } from './auditLog.model.js';
import { User } from '../auth/user.model.js';

const updateRoleSchema = z.object({
  role: z.enum(['fan', 'admin']),
});

export function createAdminRouter(env) {
  const router = Router();
  const requireAuth = createRequireAuth(env);

  router.use(requireAuth, requireRole('admin'));

  router.patch(
    '/users/:id/role',
    validate({ body: updateRoleSchema }),
    asyncHandler(async (req, res) => {
      const target = await User.findByIdAndUpdate(
        req.params.id,
        { $set: { role: req.body.role } },
        { returnDocument: 'after', runValidators: true },
      );

      if (!target) {
        throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
      }

      await AuditLog.create({
        actorId: req.user._id,
        action: 'update_role',
        targetType: 'user',
        targetId: target._id.toString(),
        details: { role: req.body.role },
      });

      res.json({ user: target.toPublicJSON() });
    }),
  );

  return router;
}
