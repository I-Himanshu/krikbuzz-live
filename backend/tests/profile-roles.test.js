import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { AuditLog, Session, User } from '../src/modules/models.js';
import { clearMemoryDb, startMemoryDb, stopMemoryDb } from './setup/memoryDb.js';

const testEnv = {
  NODE_ENV: 'test',
  JWT_ACCESS_SECRET: 'test-access-secret-123456',
  JWT_REFRESH_SECRET: 'test-refresh-secret-654321',
  JWT_ACCESS_TTL: '15m',
  JWT_REFRESH_TTL: '7d',
};

describe('Roles, admin promote, and profile endpoints (T07)', () => {
  const app = createApp({ env: testEnv });

  beforeAll(async () => {
    await startMemoryDb();
    await Promise.all([User.init(), Session.init(), AuditLog.init()]);
  });

  afterEach(async () => {
    await clearMemoryDb();
  });

  afterAll(async () => {
    await stopMemoryDb();
  });

  async function signupFan(email, name = 'Fan User') {
    const res = await request(app).post('/api/auth/signup').send({
      email,
      password: 'Password123!',
      name,
    });
    return { token: res.body.token, user: res.body.user };
  }

  async function createAdminToken() {
    const passwordHash = await bcrypt.hash('AdminPass123!', 10);
    await User.create({
      email: 'admin@example.com',
      passwordHash,
      name: 'Admin User',
      role: 'admin',
    });
    const res = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'AdminPass123!',
    });
    return res.body.token;
  }

  it('GET/PATCH /api/me reads and updates profile fields and rejects duplicate usernames', async () => {
    const fan1 = await signupFan('one@example.com', 'One');
    const fan2 = await signupFan('two@example.com', 'Two');

    const patchRes = await request(app)
      .patch('/api/me')
      .set('Authorization', `Bearer ${fan1.token}`)
      .send({
        username: 'virat_fan',
        displayName: 'King Kohli Fan',
        favouriteTeam: 'IND',
        country: 'India',
        timezone: 'Asia/Kolkata',
      });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.user.username).toBe('virat_fan');
    expect(patchRes.body.user.favouriteTeam).toBe('IND');

    const getRes = await request(app).get('/api/me').set('Authorization', `Bearer ${fan1.token}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.user.displayName).toBe('King Kohli Fan');

    const dupRes = await request(app)
      .patch('/api/me')
      .set('Authorization', `Bearer ${fan2.token}`)
      .send({ username: 'virat_fan' });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('USERNAME_TAKEN');
  });

  it('returns 401 without token and 403 when a fan calls admin role endpoint', async () => {
    const fan = await signupFan('fan@example.com');

    const noAuth = await request(app)
      .patch(`/api/admin/users/${fan.user.id}/role`)
      .send({ role: 'admin' });
    expect(noAuth.status).toBe(401);

    const forbidden = await request(app)
      .patch(`/api/admin/users/${fan.user.id}/role`)
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ role: 'admin' });
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.code).toBe('FORBIDDEN');
  });

  it('allows admin to promote a fan and writes an audit log entry', async () => {
    const fan = await signupFan('promote@example.com');
    const adminToken = await createAdminToken();

    const res = await request(app)
      .patch(`/api/admin/users/${fan.user.id}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'admin' });

    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('admin');

    const log = await AuditLog.findOne({ action: 'update_role', targetId: fan.user.id });
    expect(log).toBeTruthy();
    expect(log.details.role).toBe('admin');
  });
});
