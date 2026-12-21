import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { createAuthController } from './auth.controller.js';
import { createAuthService } from './auth.service.js';
import { loginSchema, signupSchema } from './auth.validation.js';

export function createAuthRouter(env, existingService = null) {
  const router = Router();
  const authService = existingService || createAuthService(env);
  const controller = createAuthController(authService, env);

  router.post('/signup', validate({ body: signupSchema }), controller.signup);
  router.post('/login', validate({ body: loginSchema }), controller.login);

  return router;
}
