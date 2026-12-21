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

function extractRefreshCookie(res) {
  const cookies = res.headers['set-cookie'] || [];
  const match = cookies.find((c) => c.startsWith('krikbuzz_refresh='));
  return match ? match.split(';')[0] : '';
}

describe('Refresh rotation, reuse detection, and sessions (T06)', () => {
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

  it('rotates refresh token and detects reuse by revoking the entire session family', async () => {
    const signup = await request(app).post('/api/auth/signup').send({
      email: 'rotate@example.com',
      password: 'Password123!',
      name: 'Rotate User',
    });
    const cookie1 = extractRefreshCookie(signup);

    const refresh1 = await request(app).post('/api/auth/refresh').set('Cookie', cookie1);
    expect(refresh1.status).toBe(200);
    expect(typeof refresh1.body.token).toBe('string');
    const cookie2 = extractRefreshCookie(refresh1);
    expect(cookie2).not.toBe(cookie1);

    // Reusing old cookie1 revokes cookie2 as well.
    const reuse = await request(app).post('/api/auth/refresh').set('Cookie', cookie1);
    expect(reuse.status).toBe(401);
    expect(reuse.body.code).toBe('TOKEN_REUSE_DETECTED');

    const afterRevoke = await request(app).post('/api/auth/refresh').set('Cookie', cookie2);
    expect(afterRevoke.status).toBe(401);
  });

  it('lists active sessions and allows revoking one without exposing token hashes', async () => {
    const s1 = await request(app).post('/api/auth/signup').set('User-Agent', 'Device-One').send({
      email: 'sessions@example.com',
      password: 'Password123!',
      name: 'Session User',
    });
    const s2 = await request(app).post('/api/auth/login').set('User-Agent', 'Device-Two').send({
      email: 'sessions@example.com',
      password: 'Password123!',
    });

    const listRes = await request(app)
      .get('/api/auth/sessions')
      .set('Authorization', `Bearer ${s1.body.token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.sessions).toHaveLength(2);
    expect(listRes.body.sessions[0]).not.toHaveProperty('refreshTokenHash');

    const targetId = listRes.body.sessions[0].id;
    const delRes = await request(app)
      .delete(`/api/auth/sessions/${targetId}`)
      .set('Authorization', `Bearer ${s2.body.token}`);
    expect(delRes.status).toBe(200);

    const afterList = await request(app)
      .get('/api/auth/sessions')
      .set('Authorization', `Bearer ${s1.body.token}`);
    expect(afterList.body.sessions).toHaveLength(1);
  });

  it('returns 401 when listing sessions without a bearer token', async () => {
    const res = await request(app).get('/api/auth/sessions');
    expect(res.status).toBe(401);
  });

  it('logout revokes current session and logout-all revokes every session', async () => {
    const s1 = await request(app).post('/api/auth/signup').send({
      email: 'logout@example.com',
      password: 'Password123!',
      name: 'Logout User',
    });
    const cookie1 = extractRefreshCookie(s1);

    await request(app).post('/api/auth/login').send({
      email: 'logout@example.com',
      password: 'Password123!',
    });

    const logoutRes = await request(app).post('/api/auth/logout').set('Cookie', cookie1);
    expect(logoutRes.status).toBe(200);

    const retry = await request(app).post('/api/auth/refresh').set('Cookie', cookie1);
    expect(retry.status).toBe(401);

    const allRes = await request(app)
      .post('/api/auth/logout-all')
      .set('Authorization', `Bearer ${s1.body.token}`);
    expect(allRes.status).toBe(200);

    const sessions = await request(app)
      .get('/api/auth/sessions')
      .set('Authorization', `Bearer ${s1.body.token}`);
    expect(sessions.body.sessions).toHaveLength(0);
  });
});
