import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { createLogger } from './config/logger.js';
import { swaggerSpec } from './config/swagger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createProfileRouter } from './modules/auth/profile.routes.js';
import { createAdminRouter } from './modules/admin/admin.routes.js';
import { createMatchesRouter } from './modules/matches/matches.routes.js';
import { createCatalogueRouter } from './modules/matches/catalogue.routes.js';
import { createSimulateRouter } from './modules/simulator/simulate.routes.js';
import { createPredictionsRouter } from './modules/predictions/predictions.routes.js';

export function createApp(options = {}) {
  const app = express();
  const logger = options.logger || createLogger();
  const allowedOrigins = (options.corsOrigin || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(pinoHttp({ logger }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/docs.json', (_req, res) => {
    res.json(swaggerSpec);
  });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

  if (options.env) {
    app.use('/api/auth', createAuthRouter(options.env, options.authService));
    app.use('/api/me', createProfileRouter(options.env));
    app.use('/api/admin', createAdminRouter(options.env));
    app.use('/api/matches', createSimulateRouter(options.env, options.simulatorManager));
    app.use('/api/matches', createPredictionsRouter(options.env));
  }

  app.use('/api/matches', createMatchesRouter());
  app.use('/api', createCatalogueRouter());

  if (options.registerRoutes) {
    options.registerRoutes(app);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
