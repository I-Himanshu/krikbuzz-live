import bcrypt from 'bcryptjs';
import { Match, Player, Team, Tournament, User } from '../modules/models.js';
import { catalogueMatches, players, teams, tournaments } from './data.js';

function buildPlayingXI(teamDoc, teamPlayers) {
  if (teamPlayers.length >= 11) {
    return teamPlayers.slice(0, 11).map((p) => ({
      playerId: p._id,
      name: p.name,
      role: p.role,
      attributes: p.attributes,
    }));
  }

  // Pad non-primary showcase squads to 11 so every catalogue match can start cleanly.
  const xi = teamPlayers.map((p) => ({
    playerId: p._id,
    name: p.name,
    role: p.role,
    attributes: p.attributes,
  }));

  let idx = xi.length + 1;
  while (xi.length < 11) {
    const isBowler = idx >= 7;
    xi.push({
      name: `${teamDoc.shortName} Player ${idx}`,
      role: isBowler ? 'bowler' : 'batter',
      attributes: {
        power: isBowler ? 40 : 72,
        technique: isBowler ? 45 : 74,
        aggression: isBowler ? 35 : 72,
        wicketTaking: isBowler ? 76 : 25,
        economy: isBowler ? 74 : 45,
      },
    });
    idx += 1;
  }

  return xi;
}

export async function seedDatabase(options = {}) {
  const adminEmail = options.adminEmail || process.env.SEED_ADMIN_EMAIL || '';
  const adminPassword = options.adminPassword || process.env.SEED_ADMIN_PASSWORD || '';
  const adminName = options.adminName || process.env.SEED_ADMIN_NAME || 'Krikbuzz Admin';

  // 1. Tournaments
  const tournamentByCode = new Map();
  for (const t of tournaments) {
    const doc = await Tournament.findOneAndUpdate({ code: t.code }, t, {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    });
    tournamentByCode.set(doc.code, doc);
  }

  // 2. Teams
  const teamByCode = new Map();
  for (const tm of teams) {
    const doc = await Team.findOneAndUpdate({ code: tm.code }, tm, {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    });
    teamByCode.set(doc.code, doc);
  }

  // 3. Players
  const playersByTeam = new Map();
  for (const p of players) {
    const team = teamByCode.get(p.teamCode);
    if (!team) continue;

    const doc = await Player.findOneAndUpdate(
      { slug: p.slug },
      { ...p, teamId: team._id },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    const list = playersByTeam.get(p.teamCode) || [];
    list.push(doc);
    playersByTeam.set(p.teamCode, list);
  }

  // 4. Catalogue matches (never overwrite live match state on repeat runs)
  for (const m of catalogueMatches) {
    const existing = await Match.findOne({ slug: m.slug });
    if (existing) continue;

    const tournament = tournamentByCode.get(m.tournamentCode);
    const homeTeam = teamByCode.get(m.homeCode);
    const awayTeam = teamByCode.get(m.awayCode);
    const homeXI = buildPlayingXI(homeTeam, playersByTeam.get(m.homeCode) || []);
    const awayXI = buildPlayingXI(awayTeam, playersByTeam.get(m.awayCode) || []);

    const striker = homeXI[0];
    const nonStriker = homeXI[1];
    const bowler = awayXI[awayXI.length - 1];

    await Match.create({
      slug: m.slug,
      title: m.title,
      tournamentId: tournament?._id,
      tournamentCode: m.tournamentCode,
      tournamentName: tournament?.name || '',
      format: m.format,
      venue: m.venue,
      pitch: m.pitch,
      oversPerInnings: m.oversPerInnings,
      maxDays: m.maxDays,
      isDemo: m.isDemo,
      isSimulated: true,
      status: m.status,
      teams: {
        home: {
          teamId: homeTeam._id,
          code: homeTeam.code,
          name: homeTeam.name,
          shortName: homeTeam.shortName,
          playingXI: homeXI,
        },
        away: {
          teamId: awayTeam._id,
          code: awayTeam.code,
          name: awayTeam.name,
          shortName: awayTeam.shortName,
          playingXI: awayXI,
        },
      },
      toss: { winnerCode: homeTeam.code, decision: 'bat' },
      simState: {
        running: m.isDemo,
        intervalMs: m.isDemo ? 2500 : 3000,
        phase: 'powerplay',
        battingTeamCode: homeTeam.code,
        bowlingTeamCode: awayTeam.code,
        strikerId: striker.playerId?.toString() || striker.name,
        nonStrikerId: nonStriker.playerId?.toString() || nonStriker.name,
        bowlerId: bowler.playerId?.toString() || bowler.name,
        nextBatterIndex: 2,
        bowlerIndex: awayXI.length - 1,
      },
      scoreboard: {
        battingTeamCode: homeTeam.code,
        bowlingTeamCode: awayTeam.code,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        overs: '0.0',
        runRate: 0,
        target: null,
        requiredRate: null,
        inningsTotals: [],
        batters: [],
        bowlers: [],
      },
      startedAt: m.isDemo ? new Date() : null,
    });
  }

  // 5. First admin (only from env / options; never via public signup)
  let adminCreated = false;
  if (adminEmail && adminPassword) {
    const normalizedEmail = adminEmail.toLowerCase().trim();
    const existingAdmin = await User.findOne({ email: normalizedEmail });
    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash(adminPassword, 10);
      await User.create({
        email: normalizedEmail,
        passwordHash,
        name: adminName,
        role: 'admin',
        username: 'admin',
        displayName: adminName,
      });
      adminCreated = true;
    }
  }

  return {
    tournaments: tournaments.length,
    teams: teams.length,
    players: players.length,
    matches: catalogueMatches.length,
    adminCreated,
  };
}
