import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Ball, Innings, Match } from '../src/modules/models.js';
import { createInMemoryEventBus } from '../src/modules/realtime/eventBus.js';
import { createSimulatorManager } from '../src/modules/simulator/manager.js';
import { seedDatabase } from '../src/seed/seedDatabase.js';
import { clearMemoryDb, startMemoryDb, stopMemoryDb } from './setup/memoryDb.js';

describe('Simulator manager (T11)', () => {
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

  it('prevents two managers from acquiring the same match lock', async () => {
    await seedDatabase();
    const demo = await Match.findOne({ slug: 'demo' });
    const bus = createInMemoryEventBus();

    const sharedLock = {
      owners: new Map(),
      async acquire(key, owner) {
        if (this.owners.has(key) && this.owners.get(key) !== owner) return false;
        this.owners.set(key, owner);
        return true;
      },
      async release(key, owner) {
        if (this.owners.get(key) === owner) this.owners.delete(key);
      },
    };

    const m1 = createSimulatorManager({ eventBus: bus, lock: sharedLock });
    const m2 = createSimulatorManager({ eventBus: bus, lock: sharedLock });

    const r1 = await m1.startMatch(demo._id.toString(), { autoLoop: false });
    const r2 = await m2.startMatch(demo._id.toString(), { autoLoop: false });

    expect(r1.started).toBe(true);
    expect(r2.started).toBe(false);
    expect(r2.reason).toBe('locked');

    await m1.stopAll();
    await m2.stopAll();
  });

  it('publishes ball and scoreboard events and isolates failing async hooks', async () => {
    await seedDatabase();
    const demo = await Match.findOne({ slug: 'demo' });
    const bus = createInMemoryEventBus();
    const received = [];
    await bus.subscribe('match:demo', (msg) => received.push(msg));

    const mgr = createSimulatorManager({
      eventBus: bus,
      rng: () => 0.5,
      onBallWritten: async () => {
        throw new Error('Simulated AI failure');
      },
    });

    const tick = await mgr.tickMatch(demo._id);
    expect(tick.seq).toBe(1);
    expect(received.some((m) => m.type === 'ball' && m.seq === 1)).toBe(true);
    expect(received.some((m) => m.type === 'scoreboard' && m.seq === 1)).toBe(true);
    await mgr.stopAll();
  });

  it('rolls over demo match while keeping seq monotonically increasing', async () => {
    await seedDatabase();
    const demo = await Match.findOne({ slug: 'demo' });
    await Match.updateOne(
      { _id: demo._id },
      {
        $set: {
          currentInnings: 2,
          lastSeq: 50,
          'scoreboard.wickets': 9,
          'scoreboard.target': 200,
          'scoreboard.runs': 150,
          'simState.forcedAction': 'wicket',
        },
      },
    );

    const mgr = createSimulatorManager({ rng: () => 0.1 });
    const tick = await mgr.tickMatch(demo._id);

    expect(tick.seq).toBe(51);
    expect(tick.transition.looped).toBe(true);

    const after = await Match.findById(demo._id);
    expect(after.lastSeq).toBe(51);
    expect(after.demoLoopCount).toBe(1);
    expect(after.currentInnings).toBe(1);
    expect(after.status).toBe('live');
    expect(after.scoreboard.runs).toBe(0);
    await mgr.stopAll();
  });

  it('resumes from lastSeq on restart without duplicating seq', async () => {
    await seedDatabase();
    const demo = await Match.findOne({ slug: 'demo' });
    const mgr1 = createSimulatorManager({ rng: () => 0.4 });
    await mgr1.tickMatch(demo._id);
    await mgr1.tickMatch(demo._id);
    await mgr1.stopAll();

    const mgr2 = createSimulatorManager({ rng: () => 0.4 });
    const t3 = await mgr2.tickMatch(demo._id);
    expect(t3.seq).toBe(3);
    await mgr2.stopAll();
  });
});
