import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Ball, Innings, Match } from '../src/modules/models.js';
import { getBallsSince, writeBallAtomic } from '../src/modules/balls/ballWriter.js';
import { seedDatabase } from '../src/seed/seedDatabase.js';
import { clearMemoryDb, startMemoryDb, stopMemoryDb } from './setup/memoryDb.js';

describe('atomic ball writer (T09)', () => {
  beforeAll(async () => {
    await startMemoryDb();
    await Promise.all([Match.init(), Ball.init(), Innings.init()]);
  });

  afterEach(async () => {
    await clearMemoryDb();
  });

  afterAll(async () => {
    await stopMemoryDb();
  });

  it('writes sequential balls with strictly increasing seq and updates scoreboard + innings', async () => {
    await seedDatabase();
    const demo = await Match.findOne({ slug: 'demo' });

    const r1 = await writeBallAtomic(demo._id, {
      legal: true,
      runs: 4,
      extras: 0,
      extraType: 'none',
      wicket: false,
      batter: { id: 'p1', name: 'Rohit Sharma' },
      bowler: { id: 'b1', name: 'Mitchell Starc' },
    });

    const r2 = await writeBallAtomic(demo._id, {
      legal: false,
      runs: 0,
      extras: 1,
      extraType: 'wide',
      wicket: false,
      batter: { id: 'p1', name: 'Rohit Sharma' },
      bowler: { id: 'b1', name: 'Mitchell Starc' },
    });

    expect(r1.seq).toBe(1);
    expect(r2.seq).toBe(2);
    expect(r2.totals.runs).toBe(5);
    expect(r2.totals.legalBalls).toBe(1);
    expect(r2.totals.overs).toBe('0.1');

    const refreshed = await Match.findById(demo._id);
    expect(refreshed.lastSeq).toBe(2);
    expect(refreshed.scoreboard.runs).toBe(5);

    const inn = await Innings.findOne({ matchId: demo._id, inningsNumber: 1 });
    expect(inn.runs).toBe(5);
    expect(inn.extras.wides).toBe(1);
  });

  it('handles concurrent writes with zero duplicate seq values', async () => {
    await seedDatabase();
    const demo = await Match.findOne({ slug: 'demo' });

    const writes = Array.from({ length: 10 }, () =>
      writeBallAtomic(demo._id, {
        legal: true,
        runs: 1,
        extras: 0,
        extraType: 'none',
        wicket: false,
        batter: { id: 'p1', name: 'Rohit Sharma' },
        bowler: { id: 'b1', name: 'Mitchell Starc' },
      }),
    );

    const results = await Promise.all(writes);
    const seqs = results.map((r) => r.seq).sort((a, b) => a - b);
    expect(seqs).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

    const since3 = await getBallsSince(demo._id, 3);
    expect(since3.map((b) => b.seq)).toEqual([4, 5, 6, 7, 8, 9, 10]);
  });

  it('clamps negative since values to 0 and returns [] when since > lastSeq', async () => {
    await seedDatabase();
    const demo = await Match.findOne({ slug: 'demo' });

    await writeBallAtomic(demo._id, {
      legal: true,
      runs: 6,
      extras: 0,
      extraType: 'none',
      wicket: false,
      batter: { id: 'p1', name: 'Rohit Sharma' },
      bowler: { id: 'b1', name: 'Mitchell Starc' },
    });

    expect((await getBallsSince(demo._id, -5)).map((b) => b.seq)).toEqual([1]);
    expect(await getBallsSince(demo._id, 999)).toEqual([]);
  });
});
