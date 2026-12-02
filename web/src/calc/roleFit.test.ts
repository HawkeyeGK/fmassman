import { describe, expect, it } from 'vitest';
import { roleFits, rolesFromBaseline, type Role } from './roleFit';
import { attrsOf } from './testAttrs';
import { round1 } from './score';
import baseline from './roles.json';
import type { BaselineRole } from './roleFit';

// Ported from RoleFitTests in the previous version. FM26-only tests are not ported: goalkeeper
// detection by attribute group, the separate goalkeeper First Touch and Passing, and null
// players. Goalkeepers are now decided by the game's positions (isGoalkeeper).

const testRole: Role = {
  id: 'test', name: 'Test Role', category: 'Test Category', phase: 'InPossession',
  weights: [['Finishing', 1], ['Pace', 1], ['Technique', 1]],
};

describe('roleFits', () => {
  it('roleFits_Returns100_WhenAllAttributesAre20', () => {
    expect(roleFits(attrsOf(20), false, [testRole], 'InPossession')[0]?.score.value).toBe(100);
  });

  it('roleFits_Returns50_WhenAllAttributesAre10', () => {
    expect(roleFits(attrsOf(10), false, [testRole], 'InPossession')[0]?.score.value).toBe(50);
  });

  it('roleFits_FiltersByPhase', () => {
    const outRole: Role = { ...testRole, id: 'out', name: 'Out Role', phase: 'OutPossession' };
    const fits = roleFits(attrsOf(10), false, [testRole, outRole], 'OutPossession');
    expect(fits.map((f) => f.roleId)).toEqual(['out']);
  });

  it('roleFits_FiltersRolesByPlayerType', () => {
    const gkRole: Role = { id: 'gk', name: 'GkRole', category: 'Goalkeeper', phase: 'InPossession', weights: [['Reflexes', 1]] };
    const fieldRole: Role = { id: 'field', name: 'FieldRole', category: 'Forward', phase: 'InPossession', weights: [['Finishing', 1]] };
    expect(roleFits(attrsOf(15), true, [gkRole, fieldRole], 'InPossession').map((f) => f.roleId)).toEqual(['gk']);
    expect(roleFits(attrsOf(15), false, [gkRole, fieldRole], 'InPossession').map((f) => f.roleId)).toEqual(['field']);
  });

  it('roleFits_GoalkeeperWeights_CalculatesCorrectly', () => {
    // (15 x 2 + 15 x 2 + 15 + 15) / (20 x 6) = 75%
    const role: Role = {
      id: 'gk', name: 'Traditional GK', category: 'Goalkeeper', phase: 'OutPossession',
      weights: [['Reflexes', 2], ['Handling', 2], ['AerialReach', 1], ['Communication', 1]],
    };
    expect(roleFits(attrsOf(15), true, [role], 'OutPossession')[0]?.score.value).toBe(75);
  });

  it('roleFits_SortsBestFirst', () => {
    const strong: Role = { ...testRole, id: 'strong', weights: [['Pace', 1]] };
    const weak: Role = { ...testRole, id: 'weak', weights: [['Finishing', 1]] };
    const fits = roleFits(attrsOf(10, { Pace: 18, Finishing: 4 }), false, [weak, strong], 'InPossession');
    expect(fits.map((f) => f.roleId)).toEqual(['strong', 'weak']);
  });

  it('roleFits_UsesRangeMidpointAndReportsSwing', () => {
    const fits = roleFits(attrsOf(10, { Finishing: { lo: 12, hi: 16 } }), false, [testRole], 'InPossession');
    const score = fits[0]!.score;
    expect(score.value).toBe(round1(((14 + 10 + 10) / 60) * 100));
    expect(score.low).toBe(round1(((12 + 10 + 10) / 60) * 100));
    expect(score.high).toBe(round1(((16 + 10 + 10) / 60) * 100));
  });
});

describe('rolesFromBaseline', () => {
  it('rolesFromBaseline_ConvertsAllEightyEightRoles', () => {
    const roles = rolesFromBaseline(baseline as unknown as BaselineRole[]);
    expect(roles).toHaveLength(88);
    expect(new Set(roles.map((r) => r.id)).size).toBe(88);
  });

  it('rolesFromBaseline_Throws_WhenWeightNamesUnknownAttribute', () => {
    const bad: BaselineRole = { Id: 'x', Name: 'X', Category: 'Striker', Phase: 'InPossession', Weights: { Speed: 1 } };
    expect(() => rolesFromBaseline([bad])).toThrow(/unknown attribute/);
  });
});

describe('round1', () => {
  it('round1_RoundsHalfToEven_LikeThePreviousVersion', () => {
    expect(round1(0.25)).toBe(0.2);
    expect(round1(0.35)).toBe(0.4);
    expect(round1(72.5)).toBe(72.5);
    expect(round1(59.66666)).toBe(59.7);
  });
});
