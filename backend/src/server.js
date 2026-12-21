import http from 'node:http';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { parseEnv } from './config/env.js';
import { createLogger } from './config/logger.js';
import { createInMemoryEventBus } from './modules/realtime/eventBus.js';
import { createReplayHandler } from './modules/realtime/replayHandler.js';
import { createWsHub } from './modules/realtime/wsHub.js';
import { createSimulatorManager } from './modules/simulator/manager.js';

async function start() {
  const env = parseEnv();
  const logger = createLogger({ level: env.LOG_LEVEL });

  await mongoose.connect(env.MONGODB_URI);
  logger.info('Connected to MongoDB');

  const eventBus = createInMemoryEventBus();
  const simulatorManager = createSimulatorManager({ eventBus, logger });

  const app = createApp({ logger, corsOrigin: env.CORS_ORIGIN, env, simulatorManager, eventBus });
  const server = http.createServer(app);
  const wsHub = createWsHub({
    server,
    eventBus,
    onConnectReplay: createReplayHandler(),
    logger,
  });

  server.listen(env.PORT, async () => {
    logger.info({ port: env.PORT }, 'Krikbuzz Live server listening');
    if (env.ENABLE_SIMULATOR) {
      const count = await simulatorManager.resumeRunningMatches();
      logger.info({ count }, 'Resumed live simulators');
    }
  });

  const shutdown = async (signal) => {
    logger.info({ signal }, 'Shutting down gracefully');
    await simulatorManager.stopAll();
    await wsHub.close();
    await eventBus.close();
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
