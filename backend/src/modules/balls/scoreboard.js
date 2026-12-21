function round2(value) {
  return Math.round(value * 100) / 100;
}

export function formatOvers(legalBalls) {
  const safeBalls = Math.max(0, Math.floor(legalBalls));
  const completedOvers = Math.floor(safeBalls / 6);
  const ballsInOver = safeBalls % 6;
  return `${completedOvers}.${ballsInOver}`;
}

export function calculateRunRate(runs, legalBalls) {
  if (legalBalls <= 0) return 0;
  return round2((runs / legalBalls) * 6);
}

export function calculateRequiredRate(runs, legalBalls, target, totalBalls) {
  if (target === null || target === undefined) return null;
  const remainingRuns = target - runs;
  if (remainingRuns <= 0) return 0;
  const remainingBalls = totalBalls - legalBalls;
  if (remainingBalls <= 0) return null;
  return round2((remainingRuns / remainingBalls) * 6);
}

export function createEmptyScoreboard({
  battingTeamCode = '',
  bowlingTeamCode = '',
  target = null,
  inningsTotals = [],
} = {}) {
  return {
    battingTeamCode,
    bowlingTeamCode,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: '0.0',
    runRate: 0,
    target,
    requiredRate: null,
    inningsTotals,
    batters: [],
    bowlers: [],
  };
}

export function applyBallToScoreboard(scoreboard, ball, { oversPerInnings = 20 } = {}) {
  const totalBalls = oversPerInnings * 6;
  const totalRuns = ball.totalRuns ?? (ball.runs || 0) + (ball.extras || 0);
  const runs = (scoreboard.runs || 0) + totalRuns;
  const wickets = (scoreboard.wickets || 0) + (ball.wicket ? 1 : 0);
  const legalBalls = (scoreboard.legalBalls || 0) + (ball.legal ? 1 : 0);
  const overs = formatOvers(legalBalls);
  const runRate = calculateRunRate(runs, legalBalls);
  const target = scoreboard.target ?? null;
  const requiredRate = calculateRequiredRate(runs, legalBalls, target, totalBalls);

  const batters = (scoreboard.batters || []).map((b) => ({ ...b }));
  if (ball.batter?.id) {
    let line = batters.find((b) => b.id === ball.batter.id);
    if (!line) {
      line = {
        id: ball.batter.id,
        name: ball.batter.name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        out: false,
        dismissal: '',
      };
      batters.push(line);
    }
    if (ball.extraType !== 'wide') {
      line.balls += 1;
    }
    line.runs += ball.runs || 0;
    if (ball.runs === 4) line.fours += 1;
    if (ball.runs === 6) line.sixes += 1;
    if (ball.wicket) {
      const dismissedId = ball.dismissedBatter || ball.batter.id;
      const outBatter = batters.find((b) => b.id === dismissedId) || line;
      outBatter.out = true;
      outBatter.dismissal = ball.wicketType || 'out';
    }
  }

  const bowlers = (scoreboard.bowlers || []).map((bw) => ({ ...bw }));
  if (ball.bowler?.id) {
    let bw = bowlers.find((entry) => entry.id === ball.bowler.id);
    if (!bw) {
      bw = {
        id: ball.bowler.id,
        name: ball.bowler.name,
        legalBalls: 0,
        overs: '0.0',
        runs: 0,
        wickets: 0,
        wides: 0,
        noBalls: 0,
      };
      bowlers.push(bw);
    }
    if (ball.legal) {
      bw.legalBalls += 1;
      bw.overs = formatOvers(bw.legalBalls);
    }
    if (ball.extraType === 'wide') bw.wides += 1;
    if (ball.extraType === 'noball') bw.noBalls += 1;
    const isByesOrLegByes = ball.extraType === 'bye' || ball.extraType === 'legbye';
    if (!isByesOrLegByes) {
      bw.runs += totalRuns;
    }
    if (ball.wicket && ball.wicketType !== 'run_out') {
      bw.wickets += 1;
    }
  }

  const totals = {
    runs,
    wickets,
    legalBalls,
    overs,
    runRate,
    target,
    requiredRate,
  };

  return {
    totals,
    scoreboard: {
      ...scoreboard,
      ...totals,
      batters,
      bowlers,
    },
  };
}
