import { Router } from 'express';
import { createRequireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createAuthController } from './auth.controller.js';
import { createAuthService } from './auth.service.js';
import { loginSchema, signupSchema } from './auth.validation.js';

export function createAuthRouter(env, existingService = null) {
  const router = Router();
  const authService = existingService || createAuthService(env);
  const controller = createAuthController(authService, env);
  const requireAuth = createRequireAuth(env);

  router.post('/signup', validate({ body: signupSchema }), controller.signup);
  router.post('/login', validate({ body: loginSchema }), controller.login);
  router.post('/refresh', controller.refresh);
  router.post('/logout', controller.logout);
  router.post('/logout-all', requireAuth, controller.logoutAll);
  router.get('/sessions', requireAuth, controller.listSessions);
  router.delete('/sessions/:sessionId', requireAuth, controller.revokeSession);

  return router;
}
