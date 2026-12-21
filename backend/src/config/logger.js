import pino from 'pino';

export function createLogger(options = {}) {
  const level = options.level || (process.env.NODE_ENV === 'test' ? 'silent' : 'info');
  return pino({
    level,
    redact: ['req.headers.authorization', 'req.headers.cookie', 'password', 'token'],
  });
}

export const logger = createLogger({ level: process.env.LOG_LEVEL });
