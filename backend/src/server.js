import http from 'node:http';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { parseEnv } from './config/env.js';
import { createLogger } from './config/logger.js';

async function start() {
  const env = parseEnv();
  const logger = createLogger({ level: env.LOG_LEVEL });

  await mongoose.connect(env.MONGODB_URI);
  logger.info('Connected to MongoDB');

  const app = createApp({ logger, corsOrigin: env.CORS_ORIGIN, env });
  const server = http.createServer(app);

  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, 'Krikbuzz Live server listening');
  });

  const shutdown = async (signal) => {
    logger.info({ signal }, 'Shutting down gracefully');
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
