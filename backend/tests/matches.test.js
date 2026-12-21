import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { writeBallAtomic } from '../src/modules/balls/ballWriter.js';
import { Ball, Innings, Match, Player, Team, Tournament } from '../src/modules/models.js';
import { seedDatabase } from '../src/seed/seedDatabase.js';
import { clearMemoryDb, startMemoryDb, stopMemoryDb } from './setup/memoryDb.js';

describe('Matches and balls?since APIs (T12)', () => {
  const app = createApp();

  beforeAll(async () => {
    await startMemoryDb();
    await Promise.all([
      Match.init(),
      Ball.init(),
      Innings.init(),
      Team.init(),
      Player.init(),
      Tournament.init(),
    ]);
  });

  afterEach(async () => {
    await clearMemoryDb();
  });

  afterAll(async () => {
    await stopMemoryDb();
  });

  it('GET /api/matches returns active matches, filters properly, and excludes archived by default', async () => {
    await seedDatabase();
    await Match.updateOne({ slug: 'ranji-mum-vs-kar' }, { $set: { status: 'archived' } });

    const allActive = await request(app).get('/api/matches');
    expect(allActive.status).toBe(200);
    expect(Array.isArray(allActive.body)).toBe(true);
    expect(allActive.body.some((m) => m.slug === 'demo')).toBe(true);
    expect(allActive.body.some((m) => m.slug === 'ranji-mum-vs-kar')).toBe(false);

    const odiOnly = await request(app).get('/api/matches?format=ODI');
    expect(odiOnly.status).toBe(200);
    expect(odiOnly.body.every((m) => m.format === 'ODI')).toBe(true);

    const archived = await request(app).get('/api/matches?status=archived');
    expect(archived.status).toBe(200);
    expect(archived.body.map((m) => m.slug)).toContain('ranji-mum-vs-kar');
  });

  it('GET /api/matches/:id/balls?since= returns exact { balls: [] } in ascending seq order', async () => {
    await seedDatabase();
    const demo = await Match.findOne({ slug: 'demo' });

    for (const runs of [0, 4, 1, 6]) {
      await writeBallAtomic(demo._id, {
        legal: true,
        runs,
        extras: 0,
        extraType: 'none',
        wicket: false,
        batter: { id: 'p1', name: 'Rohit Sharma' },
        bowler: { id: 'b1', name: 'Mitchell Starc' },
      });
    }

    const res = await request(app).get('/api/matches/demo/balls?since=2');
    expect(res.status).toBe(200);
    expect(res.body.balls.map((b) => b.seq)).toEqual([3, 4]);
    expect(res.body.balls.map((b) => b.runs)).toEqual([1, 6]);

    const future = await request(app).get('/api/matches/demo/balls?since=50');
    expect(future.status).toBe(200);
    expect(future.body).toEqual({ balls: [] });
  });

  it('GET /api/matches/:id/balls returns 404 for unknown match', async () => {
    const res = await request(app).get('/api/matches/non-existent/balls?since=0');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('MATCH_NOT_FOUND');
  });

  it('GET /api/matches/:id/scorecard and catalogue endpoints return data cleanly', async () => {
    await seedDatabase();
    const sc = await request(app).get('/api/matches/demo/scorecard');
    expect(sc.status).toBe(200);
    expect(sc.body.isSimulated).toBe(true);

    const teams = await request(app).get('/api/teams');
    expect(teams.status).toBe(200);
    expect(teams.body.teams.length).toBeGreaterThanOrEqual(15);

    const players = await request(app).get('/api/players?team=IND');
    expect(players.status).toBe(200);
    expect(players.body.players).toHaveLength(11);

    const tournaments = await request(app).get('/api/tournaments');
    expect(tournaments.status).toBe(200);
    expect(tournaments.body.tournaments.length).toBeGreaterThanOrEqual(9);
  });
});
