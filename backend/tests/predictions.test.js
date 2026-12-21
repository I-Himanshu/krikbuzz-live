import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { writeBallAtomic } from '../src/modules/balls/ballWriter.js';
import { Ball, Innings, Match, Prediction, Session, User } from '../src/modules/models.js';
import { seedDatabase } from '../src/seed/seedDatabase.js';
import { clearMemoryDb, startMemoryDb, stopMemoryDb } from './setup/memoryDb.js';

const testEnv = {
  NODE_ENV: 'test',
  JWT_ACCESS_SECRET: 'test-access-secret-123456',
  JWT_REFRESH_SECRET: 'test-refresh-secret-654321',
  JWT_ACCESS_TTL: '15m',
  JWT_REFRESH_TTL: '7d',
};

describe('Prediction API (T17)', () => {
  const app = createApp({ env: testEnv });

  beforeAll(async () => {
    await startMemoryDb();
    await Promise.all([
      User.init(),
      Session.init(),
      Match.init(),
      Ball.init(),
      Innings.init(),
      Prediction.init(),
    ]);
  });

  afterEach(async () => {
    await clearMemoryDb();
  });

  afterAll(async () => {
    await stopMemoryDb();
  });

  async function signupFan(email = 'fan@example.com') {
    const res = await request(app).post('/api/auth/signup').send({
      email,
      password: 'Password123!',
      name: 'Predictor Fan',
    });
    return res.body.token;
  }

  it('requires authentication and validates bucket values', async () => {
    await seedDatabase();
    const unauth = await request(app)
      .post('/api/matches/demo/predictions')
      .send({ innings: 1, over: 1, bucket: '6-10' });
    expect(unauth.status).toBe(401);

    const token = await signupFan();
    const invalid = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${token}`)
      .send({ innings: 1, over: 1, bucket: '100+' });
    expect(invalid.status).toBe(400);
  });

  it('creates and replaces predictions for an unlocked over without duplicates', async () => {
    await seedDatabase();
    const token = await signupFan();
    const auth = { Authorization: `Bearer ${token}` };

    const first = await request(app)
      .post('/api/matches/demo/predictions')
      .set(auth)
      .send({ innings: 1, over: 2, bucket: '0-5' });
    expect(first.status).toBe(200);
    expect(first.body.bucket).toBe('0-5');

    const replace = await request(app)
      .post('/api/matches/demo/predictions')
      .set(auth)
      .send({ innings: 1, over: 2, bucket: '11+' });
    expect(replace.status).toBe(200);
    expect(replace.body.bucket).toBe('11+');
    expect(await Prediction.countDocuments()).toBe(1);

    const mine = await request(app).get('/api/matches/demo/predictions/me').set(auth);
    expect(mine.status).toBe(200);
    expect(mine.body.predictions).toHaveLength(1);
    expect(mine.body.predictions[0].bucket).toBe('11+');
  });

  it('locks predictions with 409 as soon as the first delivery (even a wide) is recorded', async () => {
    await seedDatabase();
    const demo = await Match.findOne({ slug: 'demo' });
    const token = await signupFan();

    await writeBallAtomic(demo._id, {
      legal: false,
      over: 0,
      ballInOver: 0,
      runs: 0,
      extras: 1,
      extraType: 'wide',
      wicket: false,
      batter: { id: 'p1', name: 'Rohit Sharma' },
      bowler: { id: 'b1', name: 'Mitchell Starc' },
    });

    const locked = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${token}`)
      .send({ innings: 1, over: 0, bucket: '6-10' });
    expect(locked.status).toBe(409);
    expect(locked.body.code).toBe('OVER_LOCKED');

    // Next over is still unlocked.
    const nextOver = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${token}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });
    expect(nextOver.status).toBe(200);
  });

  it('keeps only one prediction under concurrent requests for the same over', async () => {
    await seedDatabase();
    const token = await signupFan();
    const auth = { Authorization: `Bearer ${token}` };

    const responses = await Promise.all([
      request(app)
        .post('/api/matches/demo/predictions')
        .set(auth)
        .send({ innings: 1, over: 3, bucket: '0-5' }),
      request(app)
        .post('/api/matches/demo/predictions')
        .set(auth)
        .send({ innings: 1, over: 3, bucket: '11+' }),
    ]);

    expect(responses.every((r) => r.status === 200 || r.status === 409)).toBe(true);
    expect(await Prediction.countDocuments()).toBe(1);
  });
});
