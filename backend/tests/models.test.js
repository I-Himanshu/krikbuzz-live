import mongoose from 'mongoose';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  Ball,
  Commentary,
  Match,
  Prediction,
  PredictionResult,
  Session,
  User,
} from '../src/modules/models.js';
import { clearMemoryDb, startMemoryDb, stopMemoryDb } from './setup/memoryDb.js';

describe('Data models and unique indexes', () => {
  beforeAll(async () => {
    await startMemoryDb();
    await Promise.all([
      User.init(),
      Session.init(),
      Match.init(),
      Ball.init(),
      Commentary.init(),
      Prediction.init(),
      PredictionResult.init(),
    ]);
  });

  afterEach(async () => {
    await clearMemoryDb();
  });

  afterAll(async () => {
    await stopMemoryDb();
  });

  it('enforces unique email and hides passwordHash in toPublicJSON', async () => {
    const user = await User.create({
      email: 'Fan@Example.com',
      passwordHash: 'hashed-secret',
      name: 'Cricket Fan',
    });

    expect(user.email).toBe('fan@example.com');
    expect(user.role).toBe('fan');
    expect(user.toPublicJSON()).not.toHaveProperty('passwordHash');

    await expect(
      User.create({
        email: 'fan@example.com',
        passwordHash: 'other',
        name: 'Duplicate',
      }),
    ).rejects.toMatchObject({ code: 11000 });
  });

  it('enforces unique (matchId, seq) on balls', async () => {
    const matchId = new mongoose.Types.ObjectId();
    const baseBall = {
      matchId,
      seq: 1,
      innings: 1,
      over: 0,
      ballInOver: 1,
      legal: true,
      batter: { id: 'p1', name: 'Batter One' },
      bowler: { id: 'b1', name: 'Bowler One' },
      runs: 4,
      totalRuns: 4,
      totals: {
        runs: 4,
        wickets: 0,
        legalBalls: 1,
        overs: '0.1',
        runRate: 24,
      },
    };

    await Ball.create(baseBall);
    await expect(Ball.create(baseBall)).rejects.toMatchObject({ code: 11000 });
  });

  it('enforces unique (matchId, userId, innings, over) on predictions and results', async () => {
    const matchId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();

    await Prediction.create({
      matchId,
      userId,
      innings: 1,
      over: 0,
      bucket: '6-10',
    });

    await expect(
      Prediction.create({
        matchId,
        userId,
        innings: 1,
        over: 0,
        bucket: '11+',
      }),
    ).rejects.toMatchObject({ code: 11000 });

    await PredictionResult.create({
      matchId,
      userId,
      innings: 1,
      over: 0,
      predictedBucket: '6-10',
      actualBucket: '6-10',
      actualRuns: 8,
      points: 10,
    });

    await expect(
      PredictionResult.create({
        matchId,
        userId,
        innings: 1,
        over: 0,
        predictedBucket: '6-10',
        actualBucket: '6-10',
        actualRuns: 8,
        points: 10,
      }),
    ).rejects.toMatchObject({ code: 11000 });
  });

  it('enforces unique (matchId, seq, lang) on commentary', async () => {
    const matchId = new mongoose.Types.ObjectId();

    await Commentary.create({ matchId, seq: 1, lang: 'en', text: 'Four runs!' });
    await Commentary.create({ matchId, seq: 1, lang: 'hinglish', text: 'Shandaar chauka!' });

    await expect(
      Commentary.create({ matchId, seq: 1, lang: 'en', text: 'Duplicate' }),
    ).rejects.toMatchObject({ code: 11000 });
  });

  it('enforces unique refreshTokenHash on sessions', async () => {
    const userId = new mongoose.Types.ObjectId();
    const expiresAt = new Date(Date.now() + 3600_000);

    await Session.create({
      userId,
      familyId: 'fam-1',
      refreshTokenHash: 'hash-1',
      expiresAt,
    });

    await expect(
      Session.create({
        userId,
        familyId: 'fam-2',
        refreshTokenHash: 'hash-1',
        expiresAt,
      }),
    ).rejects.toMatchObject({ code: 11000 });
  });
});
