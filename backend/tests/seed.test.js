import bcrypt from 'bcryptjs';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Match, Player, Team, Tournament, User } from '../src/modules/models.js';
import { seedDatabase } from '../src/seed/seedDatabase.js';
import { clearMemoryDb, startMemoryDb, stopMemoryDb } from './setup/memoryDb.js';

describe('seedDatabase', () => {
  beforeAll(async () => {
    await startMemoryDb();
  });

  afterEach(async () => {
    await clearMemoryDb();
  });

  afterAll(async () => {
    await stopMemoryDb();
  });

  it('seeds tournaments, teams, players, catalogue matches including demo, and first admin', async () => {
    const summary = await seedDatabase({
      adminEmail: 'admin@krikbuzz.test',
      adminPassword: 'StrongTestPassword123!',
      adminName: 'Test Admin',
    });

    expect(summary.adminCreated).toBe(true);
    expect(await Tournament.countDocuments()).toBeGreaterThanOrEqual(9);
    expect(await Team.countDocuments()).toBeGreaterThanOrEqual(15);
    expect(await Player.countDocuments()).toBeGreaterThanOrEqual(30);

    const demo = await Match.findOne({ slug: 'demo' });
    expect(demo).toBeTruthy();
    expect(demo.isDemo).toBe(true);
    expect(demo.isSimulated).toBe(true);
    expect(demo.status).toBe('live');
    expect(demo.teams.home.playingXI).toHaveLength(11);
    expect(demo.teams.away.playingXI).toHaveLength(11);

    const formats = await Match.distinct('format');
    expect(formats).toEqual(expect.arrayContaining(['T20I', 'T20', 'ODI', 'Test', 'The Hundred']));

    const admin = await User.findOne({ email: 'admin@krikbuzz.test' });
    expect(admin.role).toBe('admin');
    expect(await bcrypt.compare('StrongTestPassword123!', admin.passwordHash)).toBe(true);
  });

  it('is idempotent when executed twice', async () => {
    const opts = {
      adminEmail: 'admin@krikbuzz.test',
      adminPassword: 'StrongTestPassword123!',
    };

    const first = await seedDatabase(opts);
    const second = await seedDatabase(opts);

    expect(first.adminCreated).toBe(true);
    expect(second.adminCreated).toBe(false);
    expect(await Match.countDocuments({ slug: 'demo' })).toBe(1);
    expect(await User.countDocuments({ role: 'admin' })).toBe(1);
  });
});
