import { describe, expect, it } from 'vitest';
import {
  applyBallToScoreboard,
  calculateRequiredRate,
  calculateRunRate,
  createEmptyScoreboard,
  formatOvers,
} from '../src/modules/balls/scoreboard.js';

describe('scoreboard math (T08)', () => {
  it('formats overs from legal balls only', () => {
    expect(formatOvers(0)).toBe('0.0');
    expect(formatOvers(5)).toBe('0.5');
    expect(formatOvers(6)).toBe('1.0');
    expect(formatOvers(119)).toBe('19.5');
    expect(formatOvers(120)).toBe('20.0');
  });

  it('calculates run rate and required rate safely without Infinity or NaN', () => {
    expect(calculateRunRate(0, 0)).toBe(0);
    expect(calculateRunRate(18, 12)).toBe(9);
    expect(calculateRequiredRate(50, 30, null, 120)).toBeNull();
    expect(calculateRequiredRate(120, 60, 180, 120)).toBe(6);
    expect(calculateRequiredRate(181, 110, 180, 120)).toBe(0);
    expect(calculateRequiredRate(170, 120, 180, 120)).toBeNull();
  });

  it('does not count wide or no-ball as legal balls and tracks extras accurately', () => {
    let sb = createEmptyScoreboard({ battingTeamCode: 'IND', bowlingTeamCode: 'AUS' });

    ({ scoreboard: sb } = applyBallToScoreboard(sb, {
      legal: false,
      runs: 0,
      extras: 1,
      extraType: 'wide',
      totalRuns: 1,
      wicket: false,
      batter: { id: 'r1', name: 'Rohit' },
      bowler: { id: 'b1', name: 'Starc' },
    }));

    expect(sb.runs).toBe(1);
    expect(sb.legalBalls).toBe(0);
    expect(sb.overs).toBe('0.0');
    expect(sb.batters[0].balls).toBe(0);
    expect(sb.bowlers[0].wides).toBe(1);
    expect(sb.bowlers[0].runs).toBe(1);

    ({ scoreboard: sb } = applyBallToScoreboard(sb, {
      legal: false,
      runs: 4,
      extras: 1,
      extraType: 'noball',
      totalRuns: 5,
      wicket: false,
      batter: { id: 'r1', name: 'Rohit' },
      bowler: { id: 'b1', name: 'Starc' },
    }));

    expect(sb.runs).toBe(6);
    expect(sb.legalBalls).toBe(0);
    expect(sb.batters[0].runs).toBe(4);
    expect(sb.batters[0].balls).toBe(1);
    expect(sb.batters[0].fours).toBe(1);
    expect(sb.bowlers[0].noBalls).toBe(1);
    expect(sb.bowlers[0].runs).toBe(6);
  });

  it('does not credit bowler for run_out or charge bowler for legbyes', () => {
    let sb = createEmptyScoreboard({ battingTeamCode: 'IND', bowlingTeamCode: 'AUS' });

    ({ scoreboard: sb } = applyBallToScoreboard(sb, {
      legal: true,
      runs: 0,
      extras: 2,
      extraType: 'legbye',
      totalRuns: 2,
      wicket: false,
      batter: { id: 'r1', name: 'Rohit' },
      bowler: { id: 'b1', name: 'Cummins' },
    }));

    expect(sb.runs).toBe(2);
    expect(sb.bowlers[0].runs).toBe(0);
    expect(sb.bowlers[0].legalBalls).toBe(1);

    ({ scoreboard: sb } = applyBallToScoreboard(sb, {
      legal: true,
      runs: 0,
      extras: 0,
      extraType: 'none',
      totalRuns: 0,
      wicket: true,
      wicketType: 'run_out',
      dismissedBatter: 'r1',
      batter: { id: 'r1', name: 'Rohit' },
      bowler: { id: 'b1', name: 'Cummins' },
    }));

    expect(sb.wickets).toBe(1);
    expect(sb.batters[0].out).toBe(true);
    expect(sb.bowlers[0].wickets).toBe(0);
  });
});
