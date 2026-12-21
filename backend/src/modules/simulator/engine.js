const WICKET_TYPES = ['bowled', 'caught', 'lbw', 'run_out', 'stumped'];

export function getPhase(legalBalls, oversPerInnings = 20) {
  const over = Math.floor(legalBalls / 6);
  const ppEnd = Math.max(1, Math.round(oversPerInnings * 0.3));
  const deathStart = Math.max(ppEnd + 1, Math.round(oversPerInnings * 0.75));

  if (over < ppEnd) return 'powerplay';
  if (over >= deathStart) return 'death';
  return 'middle';
}

export function buildOutcomeWeights({
  batter = {},
  bowler = {},
  pitch = 'balanced',
  phase = 'middle',
  requiredRate = null,
  isFreeHit = false,
} = {}) {
  const bAttr = batter.attributes || {};
  const bwAttr = bowler.attributes || {};

  const batSkill = ((bAttr.power ?? 65) + (bAttr.technique ?? 65) + (bAttr.aggression ?? 65)) / 300;
  const bowlSkill = ((bwAttr.wicketTaking ?? 60) + (bwAttr.economy ?? 60)) / 200;
  const pitchBoost =
    pitch === 'flat' ? 0.15 : pitch === 'green' ? -0.1 : pitch === 'dusty' ? -0.05 : 0;

  let fourWeight = 11;
  let sixWeight = 5;
  let wicketWeight = 5.5;
  let dotWeight = 32;

  if (phase === 'powerplay') {
    fourWeight += 4;
    sixWeight += 1.5;
    dotWeight -= 2;
  } else if (phase === 'death') {
    fourWeight += 5;
    sixWeight += 5;
    wicketWeight += 2.5;
    dotWeight -= 7;
  }

  if (requiredRate !== null && requiredRate >= 10) {
    sixWeight += 3;
    fourWeight += 2;
    wicketWeight += 2;
    dotWeight -= 3;
  }

  fourWeight = Math.max(2, fourWeight * (1 + batSkill * 0.35 + pitchBoost - bowlSkill * 0.25));
  sixWeight = Math.max(1, sixWeight * (1 + batSkill * 0.45 + pitchBoost - bowlSkill * 0.25));
  wicketWeight = Math.max(
    1,
    wicketWeight * (1 + bowlSkill * 0.4 - batSkill * 0.25 - pitchBoost * 0.5),
  );
  dotWeight = Math.max(10, dotWeight);

  if (isFreeHit) {
    // Only run-outs are possible on a free hit in limited-overs cricket.
    wicketWeight = 0.4;
  }

  return [
    { key: 'dot', weight: dotWeight },
    { key: '1', weight: 34 },
    { key: '2', weight: 8 },
    { key: '3', weight: 1.5 },
    { key: '4', weight: fourWeight },
    { key: '6', weight: sixWeight },
    { key: 'wide', weight: 3.5 },
    { key: 'noball', weight: 1.2 },
    { key: 'bye', weight: 0.8 },
    { key: 'legbye', weight: 1.5 },
    { key: 'wicket', weight: wicketWeight },
  ];
}

function drawWeighted(weights, rng) {
  const total = weights.reduce((sum, item) => sum + item.weight, 0);
  let target = rng() * total;
  for (const item of weights) {
    target -= item.weight;
    if (target <= 0) return item.key;
  }
  return weights[0].key;
}

export function pickDeliveryOutcome({
  match,
  batter,
  bowler,
  forcedAction = null,
  rng = Math.random,
}) {
  const scoreboard = match.scoreboard || {};
  const legalBalls = scoreboard.legalBalls || 0;
  const phase = getPhase(legalBalls, match.oversPerInnings || 20);
  const isFreeHit = Boolean(match.simState?.freeHit);

  let outcomeKey;
  if (forcedAction === 'boundary') {
    outcomeKey = rng() < 0.45 ? '6' : '4';
  } else if (forcedAction === 'wicket') {
    outcomeKey = 'wicket';
  } else if (forcedAction === 'extras') {
    outcomeKey = rng() < 0.7 ? 'wide' : 'noball';
  } else {
    const weights = buildOutcomeWeights({
      batter,
      bowler,
      pitch: match.pitch,
      phase,
      requiredRate: scoreboard.requiredRate ?? null,
      isFreeHit,
    });
    outcomeKey = drawWeighted(weights, rng);
  }

  const base = {
    legal: true,
    runs: 0,
    extras: 0,
    extraType: 'none',
    wicket: false,
    wicketType: 'none',
    dismissedBatter: null,
    isFreeHit,
    phase,
  };

  switch (outcomeKey) {
    case 'dot':
      return base;
    case '1':
    case '2':
    case '3':
    case '4':
    case '6':
      return { ...base, runs: Number(outcomeKey) };
    case 'wide':
      return { ...base, legal: false, extras: 1, extraType: 'wide' };
    case 'noball':
      return { ...base, legal: false, extras: 1, extraType: 'noball' };
    case 'bye':
      return { ...base, extras: 1, extraType: 'bye' };
    case 'legbye':
      return { ...base, extras: 1, extraType: 'legbye' };
    case 'wicket': {
      const wicketType = isFreeHit
        ? 'run_out'
        : WICKET_TYPES[Math.floor(rng() * WICKET_TYPES.length)];
      return {
        ...base,
        wicket: true,
        wicketType,
        dismissedBatter: batter.id,
      };
    }
    default:
      return base;
  }
}

export function getPlayerKey(player) {
  return player.playerId?.toString?.() || player.id || player.name;
}

export function findTeamByCode(match, code) {
  if (match.teams.home.code === code) return match.teams.home;
  return match.teams.away;
}

export function resolveCurrentParticipants(match) {
  const sim = match.simState || {};
  const battingTeam = findTeamByCode(match, sim.battingTeamCode || match.teams.home.code);
  const bowlingTeam = findTeamByCode(match, sim.bowlingTeamCode || match.teams.away.code);

  const batXI = battingTeam.playingXI || [];
  const bowlXI = bowlingTeam.playingXI || [];

  const strikerDoc = batXI.find((p) => getPlayerKey(p) === sim.strikerId) ||
    batXI[0] || { name: 'Batter 1' };
  const bowlerDoc = bowlXI.find((p) => getPlayerKey(p) === sim.bowlerId) ||
    bowlXI[bowlXI.length - 1] || { name: 'Bowler 1' };

  return {
    battingTeam,
    bowlingTeam,
    batter: {
      id: getPlayerKey(strikerDoc),
      name: strikerDoc.name,
      attributes: strikerDoc.attributes,
    },
    bowler: { id: getPlayerKey(bowlerDoc), name: bowlerDoc.name, attributes: bowlerDoc.attributes },
  };
}

export function advanceMatchState(match, delivery, totals) {
  const sim = match.simState || {};
  const battingTeam = findTeamByCode(match, sim.battingTeamCode || match.teams.home.code);
  const bowlingTeam = findTeamByCode(match, sim.bowlingTeamCode || match.teams.away.code);
  const batXI = battingTeam.playingXI || [];
  const bowlXI = bowlingTeam.playingXI || [];

  let strikerId = sim.strikerId;
  let nonStrikerId = sim.nonStrikerId;
  let bowlerId = sim.bowlerId;
  let nextBatterIndex = sim.nextBatterIndex ?? 2;
  let bowlerIndex = sim.bowlerIndex ?? Math.max(0, bowlXI.length - 1);
  let freeHit = Boolean(sim.freeHit);

  // Free hit rules apply in limited-overs cricket.
  if (delivery.extraType === 'noball' && match.format !== 'Test') {
    freeHit = true;
  } else if (delivery.legal) {
    freeHit = false;
  }

  // Bring in new batter if wicket fell and team is not all out.
  if (delivery.wicket && totals.wickets < 10 && nextBatterIndex < batXI.length) {
    const incoming = batXI[nextBatterIndex];
    strikerId = getPlayerKey(incoming);
    nextBatterIndex += 1;
  }

  // Rotate strike on odd batter runs (or odd bye/legbye).
  const runsForRotation =
    delivery.extraType === 'wide' || delivery.extraType === 'noball'
      ? delivery.runs
      : delivery.runs + delivery.extras;
  if (runsForRotation % 2 === 1) {
    [strikerId, nonStrikerId] = [nonStrikerId, strikerId];
  }

  const legalBefore = match.scoreboard?.legalBalls || 0;
  const overCompleted = delivery.legal && totals.legalBalls > 0 && totals.legalBalls % 6 === 0;
  const completedOver = overCompleted ? Math.floor(legalBefore / 6) : null;

  if (overCompleted) {
    [strikerId, nonStrikerId] = [nonStrikerId, strikerId];
    if (bowlXI.length > 0) {
      bowlerIndex = (bowlerIndex - 1 + bowlXI.length) % bowlXI.length;
      if (bowlerIndex < Math.max(0, bowlXI.length - 5)) {
        bowlerIndex = bowlXI.length - 1;
      }
      bowlerId = getPlayerKey(bowlXI[bowlerIndex]);
    }
  }

  const oversLimitBalls = (match.oversPerInnings || 20) * 6;
  const target = totals.target ?? null;
  const targetChased = target !== null && totals.runs >= target;
  const allOut = totals.wickets >= 10;
  const oversDone = totals.legalBalls >= oversLimitBalls;

  const inningsEnded = targetChased || allOut || oversDone;
  const isFinalInnings = (match.currentInnings || 1) >= 2;
  const matchEnded = inningsEnded && (isFinalInnings || targetChased);

  let result = '';
  if (matchEnded) {
    if (targetChased) {
      result = `${battingTeam.shortName} won by ${10 - totals.wickets} wickets`;
    } else if (target !== null && totals.runs === target - 1) {
      result = 'Match tied';
    } else if (target !== null) {
      result = `${bowlingTeam.shortName} won by ${target - 1 - totals.runs} runs`;
    } else {
      result = 'Match completed';
    }
  }

  return {
    inningsEnded,
    matchEnded,
    result,
    overCompleted,
    completedOver,
    simStatePatch: {
      strikerId,
      nonStrikerId,
      bowlerId,
      nextBatterIndex,
      bowlerIndex,
      freeHit,
      forcedAction: null,
      phase: getPhase(totals.legalBalls, match.oversPerInnings || 20),
      ...(result ? { result } : {}),
    },
  };
}
