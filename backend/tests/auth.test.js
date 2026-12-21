import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Session, User } from '../src/modules/models.js';
import { clearMemoryDb, startMemoryDb, stopMemoryDb } from './setup/memoryDb.js';

const testEnv = {
  NODE_ENV: 'test',
  JWT_ACCESS_SECRET: 'test-access-secret-123456',
  JWT_REFRESH_SECRET: 'test-refresh-secret-654321',
  JWT_ACCESS_TTL: '15m',
  JWT_REFRESH_TTL: '7d',
};

describe('Auth signup and login (T05)', () => {
  const app = createApp({ env: testEnv });

  beforeAll(async () => {
    await startMemoryDb();
    await Promise.all([User.init(), Session.init()]);
  });

  afterEach(async () => {
    await clearMemoryDb();
  });

  afterAll(async () => {
    await stopMemoryDb();
  });

  it('POST /api/auth/signup creates a fan, returns { token, user }, and sets refresh cookie', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      email: 'Fan@Example.com',
      password: 'Password123!',
      name: 'Rohit Fan',
      role: 'admin',
    });

    expect(res.status).toBe(201);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.email).toBe('fan@example.com');
    expect(res.body.user.role).toBe('fan');
    expect(res.body.user).not.toHaveProperty('passwordHash');
    expect(res.headers['set-cookie']?.[0]).toMatch(/krikbuzz_refresh=/);
    expect(res.headers['set-cookie']?.[0]).toMatch(/HttpOnly/i);
    expect(await Session.countDocuments()).toBe(1);
  });

  it('POST /api/auth/signup returns 409 for duplicate email', async () => {
    await request(app).post('/api/auth/signup').send({
      email: 'dup@example.com',
      password: 'Password123!',
      name: 'First',
    });

    const res = await request(app).post('/api/auth/signup').send({
      email: 'dup@example.com',
      password: 'Password123!',
      name: 'Second',
    });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('EMAIL_EXISTS');
  });

  it('POST /api/auth/signup returns 400 on invalid input', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      email: 'not-an-email',
      password: '123',
      name: 'A',
    });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/auth/login returns { token, user } for valid credentials and 401 for wrong password', async () => {
    await request(app).post('/api/auth/signup').send({
      email: 'player@example.com',
      password: 'Password123!',
      name: 'Virat Fan',
    });

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'player@example.com',
      password: 'Password123!',
    });
    expect(okRes.status).toBe(200);
    expect(typeof okRes.body.token).toBe('string');
    expect(okRes.body.user.email).toBe('player@example.com');

    const badRes = await request(app).post('/api/auth/login').send({
      email: 'player@example.com',
      password: 'WrongPassword!',
    });
    expect(badRes.status).toBe(401);
    expect(badRes.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('POST /api/auth/login returns 403 for restricted or banned users', async () => {
    await request(app).post('/api/auth/signup').send({
      email: 'banned@example.com',
      password: 'Password123!',
      name: 'Restricted User',
    });
    await User.updateOne(
      { email: 'banned@example.com' },
      { status: 'restricted', restrictionReason: 'Repeated chat abuse' },
    );

    const res = await request(app).post('/api/auth/login').send({
      email: 'banned@example.com',
      password: 'Password123!',
    });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCOUNT_RESTRICTED');
  });
});
