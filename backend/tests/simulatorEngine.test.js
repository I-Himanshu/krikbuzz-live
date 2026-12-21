import { describe, expect, it } from 'vitest';
import {
  advanceMatchState,
  buildOutcomeWeights,
  getPhase,
  pickDeliveryOutcome,
} from '../src/modules/simulator/engine.js';

function makeSampleMatch(overrides = {}) {
  const mkXI = (prefix) =>
    Array.from({ length: 11 }, (_, i) => ({
      id: `${prefix}${i}`,
      name: `${prefix} Player ${i}`,
      attributes: { power: 75, technique: 75, aggression: 75, wicketTaking: 70, economy: 70 },
    }));

  return {
    format: 'T20I',
    pitch: 'balanced',
    oversPerInnings: 20,
    currentInnings: 1,
    teams: {
      home: { code: 'IND', shortName: 'IND', playingXI: mkXI('ind-') },
      away: { code: 'AUS', shortName: 'AUS', playingXI: mkXI('aus-') },
    },
    simState: {
      battingTeamCode: 'IND',
      bowlingTeamCode: 'AUS',
      strikerId: 'ind-0',
      nonStrikerId: 'ind-1',
      bowlerId: 'aus-10',
      nextBatterIndex: 2,
      bowlerIndex: 10,
      freeHit: false,
      phase: 'powerplay',
    },
    scoreboard: {
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      target: null,
    },
    ...overrides,
  };
}

describe('T20 simulator engine (T10)', () => {
  it('detects powerplay, middle, and death phases for T20', () => {
    expect(getPhase(0, 20)).toBe('powerplay');
    expect(getPhase(35, 20)).toBe('powerplay');
    expect(getPhase(36, 20)).toBe('middle');
    expect(getPhase(89, 20)).toBe('middle');
    expect(getPhase(90, 20)).toBe('death');
  });

  it('respects free hit rules and admin forced actions', () => {
    const freeHitWeights = buildOutcomeWeights({ isFreeHit: true });
    const normalWeights = buildOutcomeWeights({ isFreeHit: false });
    expect(freeHitWeights.find((w) => w.key === 'wicket').weight).toBeLessThan(
      normalWeights.find((w) => w.key === 'wicket').weight,
    );

    const match = makeSampleMatch();
    const batter = { id: 'ind-0', name: 'IND Player 0' };
    const bowler = { id: 'aus-10', name: 'AUS Player 10' };

    const boundary = pickDeliveryOutcome({
      match,
      batter,
      bowler,
      forcedAction: 'boundary',
      rng: () => 0.1,
    });
    expect([4, 6]).toContain(boundary.runs);

    const wicket = pickDeliveryOutcome({
      match,
      batter,
      bowler,
      forcedAction: 'wicket',
      rng: () => 0.2,
    });
    expect(wicket.wicket).toBe(true);

    const extras = pickDeliveryOutcome({
      match,
      batter,
      bowler,
      forcedAction: 'extras',
      rng: () => 0.9,
    });
    expect(extras.legal).toBe(false);
    expect(['wide', 'noball']).toContain(extras.extraType);
  });

  it('sets free hit after no-ball and clears it after next legal ball', () => {
    const match = makeSampleMatch();
    const afterNb = advanceMatchState(
      match,
      { legal: false, runs: 0, extras: 1, extraType: 'noball', wicket: false },
      { runs: 1, wickets: 0, legalBalls: 0, target: null },
    );
    expect(afterNb.simStatePatch.freeHit).toBe(true);

    const afterLegal = advanceMatchState(
      { ...match, simState: { ...match.simState, freeHit: true } },
      { legal: true, runs: 0, extras: 0, extraType: 'none', wicket: false },
      { runs: 1, wickets: 0, legalBalls: 1, target: null },
    );
    expect(afterLegal.simStatePatch.freeHit).toBe(false);
  });

  it('rotates strike on odd runs, ends over at 6th legal ball, and brings in new batter on wicket', () => {
    const match = makeSampleMatch({
      scoreboard: { runs: 10, wickets: 0, legalBalls: 5, target: null },
    });

    const overEnd = advanceMatchState(
      match,
      { legal: true, runs: 0, extras: 0, extraType: 'none', wicket: false },
      { runs: 10, wickets: 0, legalBalls: 6, target: null },
    );
    expect(overEnd.overCompleted).toBe(true);
    expect(overEnd.completedOver).toBe(0);
    expect(overEnd.simStatePatch.strikerId).toBe('ind-1');
    expect(overEnd.simStatePatch.bowlerId).toBe('aus-9');

    const wicketState = advanceMatchState(
      match,
      { legal: true, runs: 0, extras: 0, extraType: 'none', wicket: true },
      { runs: 10, wickets: 1, legalBalls: 6, target: null },
    );
    expect(wicketState.simStatePatch.nonStrikerId).toBe('ind-2');
    expect(wicketState.simStatePatch.nextBatterIndex).toBe(3);
  });

  it('detects innings end on all-out, overs complete, or target chased', () => {
    const match1 = makeSampleMatch();
    expect(
      advanceMatchState(
        match1,
        { legal: true, runs: 0, extras: 0, extraType: 'none', wicket: true },
        { runs: 100, wickets: 10, legalBalls: 60, target: null },
      ).inningsEnded,
    ).toBe(true);

    expect(
      advanceMatchState(
        match1,
        { legal: true, runs: 1, extras: 0, extraType: 'none', wicket: false },
        { runs: 165, wickets: 4, legalBalls: 120, target: null },
      ).inningsEnded,
    ).toBe(true);

    const chaseMatch = makeSampleMatch({ currentInnings: 2 });
    const chased = advanceMatchState(
      chaseMatch,
      { legal: true, runs: 4, extras: 0, extraType: 'none', wicket: false },
      { runs: 166, wickets: 3, legalBalls: 112, target: 166 },
    );
    expect(chased.inningsEnded).toBe(true);
    expect(chased.matchEnded).toBe(true);
    expect(chased.result).toMatch(/won by 7 wickets/);
  });
});
