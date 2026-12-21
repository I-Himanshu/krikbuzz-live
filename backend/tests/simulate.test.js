import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { AuditLog, Ball, Innings, Match, Session, User } from '../src/modules/models.js';
import { createSimulatorManager } from '../src/modules/simulator/manager.js';
import { seedDatabase } from '../src/seed/seedDatabase.js';
import { clearMemoryDb, startMemoryDb, stopMemoryDb } from './setup/memoryDb.js';

const testEnv = {
  NODE_ENV: 'test',
  JWT_ACCESS_SECRET: 'test-access-secret-123456',
  JWT_REFRESH_SECRET: 'test-refresh-secret-654321',
  JWT_ACCESS_TTL: '15m',
  JWT_REFRESH_TTL: '7d',
};

describe('POST /api/matches/:id/simulate (T15)', () => {
  let simulatorManager;
  let app;

  beforeAll(async () => {
    await startMemoryDb();
    await Promise.all([
      User.init(),
      Session.init(),
      Match.init(),
      Ball.init(),
      Innings.init(),
      AuditLog.init(),
    ]);
    simulatorManager = createSimulatorManager({ rng: () => 0.2 });
    app = createApp({ env: testEnv, simulatorManager });
  });

  afterEach(async () => {
    await simulatorManager.stopAll();
    await clearMemoryDb();
  });

  afterAll(async () => {
    await simulatorManager.stopAll();
    await stopMemoryDb();
  });

  async function loginAs(role) {
    const email = `${role}@example.com`;
    const passwordHash = await bcrypt.hash('Password123!', 10);
    await User.create({ email, passwordHash, name: role, role });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'Password123!' });
    return res.body.token;
  }

  it('returns 401 without token and 403 for fan role', async () => {
    await seedDatabase();
    const fanToken = await loginAs('fan');

    const unauth = await request(app).post('/api/matches/demo/simulate').send({ action: 'pause' });
    expect(unauth.status).toBe(401);

    const forbidden = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ action: 'pause' });
    expect(forbidden.status).toBe(403);
  });

  it('validates simulator action and required fields', async () => {
    await seedDatabase();
    const adminToken = await loginAs('admin');

    const badAction = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'explode' });
    expect(badAction.status).toBe(400);

    const missingSpeed = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'speed' });
    expect(missingSpeed.status).toBe(400);
  });

  it('executes admin controls (start, speed, boundary, edit_state, pause) and writes audit logs', async () => {
    await seedDatabase();
    const adminToken = await loginAs('admin');
    const auth = { Authorization: `Bearer ${adminToken}` };

    const startRes = await request(app)
      .post('/api/matches/ipl-mi-vs-csk/simulate')
      .set(auth)
      .send({ action: 'start', intervalMs: 1000 });
    expect(startRes.status).toBe(200);
    expect(startRes.body.status).toBe('live');

    const speedRes = await request(app)
      .post('/api/matches/ipl-mi-vs-csk/simulate')
      .set(auth)
      .send({ action: 'speed', intervalMs: 500 });
    expect(speedRes.body.simState.intervalMs).toBe(500);

    const boundaryRes = await request(app)
      .post('/api/matches/ipl-mi-vs-csk/simulate')
      .set(auth)
      .send({ action: 'boundary' });
    expect(boundaryRes.body.simState.forcedAction).toBe('boundary');

    const editRes = await request(app)
      .post('/api/matches/ipl-mi-vs-csk/simulate')
      .set(auth)
      .send({ action: 'edit_state', state: { runs: 120, wickets: 3, phase: 'death' } });
    expect(editRes.body.scoreboard.runs).toBe(120);
    expect(editRes.body.scoreboard.wickets).toBe(3);

    const pauseRes = await request(app)
      .post('/api/matches/ipl-mi-vs-csk/simulate')
      .set(auth)
      .send({ action: 'pause' });
    expect(pauseRes.body.status).toBe('paused');

    expect(await AuditLog.countDocuments()).toBe(5);
  });

  it('keeps demo match live with continuing seq on admin reset', async () => {
    await seedDatabase();
    const adminToken = await loginAs('admin');
    await Match.updateOne({ slug: 'demo' }, { $set: { lastSeq: 25 } });

    const resetRes = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'reset' });

    expect(resetRes.status).toBe(200);
    expect(resetRes.body.status).toBe('live');
    expect(resetRes.body.lastSeq).toBe(25);
  });
});
