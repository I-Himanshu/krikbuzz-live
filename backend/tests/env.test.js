import { describe, expect, it } from 'vitest';
import { parseEnv } from '../src/config/env.js';

describe('parseEnv', () => {
  it('parses valid environment variables with defaults', () => {
    const env = parseEnv({
      JWT_ACCESS_SECRET: 'test-access-secret-1234',
      JWT_REFRESH_SECRET: 'test-refresh-secret-5678',
    });

    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(4000);
    expect(env.ENABLE_SIMULATOR).toBe(true);
    expect(env.ARCHIVE_AFTER_DAYS).toBe(7);
    expect(env.REDIS_URL).toBe('');
  });

  it('rejects missing or short JWT secrets', () => {
    expect(() =>
      parseEnv({
        JWT_ACCESS_SECRET: 'short',
        JWT_REFRESH_SECRET: 'test-refresh-secret-5678',
      }),
    ).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('coerces ENABLE_SIMULATOR=false to boolean false', () => {
    const env = parseEnv({
      JWT_ACCESS_SECRET: 'test-access-secret-1234',
      JWT_REFRESH_SECRET: 'test-refresh-secret-5678',
      ENABLE_SIMULATOR: 'false',
    });

    expect(env.ENABLE_SIMULATOR).toBe(false);
  });
});
