import { describe, expect, it } from 'vitest';
import { GOALKEEPER_ATTRS, OUTFIELD_ATTRS } from '../calc/attrs';
import {
  DEFAULT_NEW_WEIGHT,
  attrsForRole,
  describeProblems,
  readablePreferred,
  baselineRoles,
  removeWeight,
  resetToBaseline,
  rolesProblems,
  setPreferred,
  setWeight,
  toCalcRoles,
} from './roleConfig';
import type { StoredRole } from './types';

const striker: StoredRole = {
  id: 'ip-st', name: 'Poacher', category: 'Striker', phase: 'InPossession', preferred: false,
  weights: { Finishing: 3, Pace: 2 },
};
const keeper: StoredRole = {
  id: 'op-gk', name: 'Goalkeeper', category: 'Goalkeeper', phase: 'OutPossession', preferred: true,
  weights: { Reflexes: 3, Handling: 2 },
};

describe('baselineRoles', () => {
  it('baselineRoles_HasEightyEightValidRolesNonePreferred', () => {
    const roles = baselineRoles();
    expect(roles).toHaveLength(88);
    expect(roles.some((r) => r.preferred)).toBe(false);
    expect(rolesProblems(roles)).toEqual([]);
  });

  it('baselineRoles_ReturnsAFreshCopyEachTime', () => {
    const first = baselineRoles();
    first[0]!.weights.Pace = 9;
    expect(baselineRoles()[0]!.weights.Pace).not.toBe(9);
  });
});

describe('toCalcRoles', () => {
  it('toCalcRoles_KeepsTheRoleAndItsWeights', () => {
    expect(toCalcRoles([striker])).toEqual([
      { id: 'ip-st', name: 'Poacher', category: 'Striker', phase: 'InPossession', weights: [['Finishing', 3], ['Pace', 2]] },
    ]);
  });

  it('toCalcRoles_DropsAWeightOnAnUnknownAttribute', () => {
    const odd = { ...striker, weights: { ...striker.weights, Sprinting: 4 } as StoredRole['weights'] };
    expect(toCalcRoles([odd])[0]!.weights).toEqual([['Finishing', 3], ['Pace', 2]]);
  });
});

describe('resetToBaseline', () => {
  it('resetToBaseline_ReplacesWeightsAndKeepsPreferred_WhenRoleStillInBaseline', () => {
    const baseline = baselineRoles();
    const first = baseline[0]!;
    const edited: StoredRole = { ...first, preferred: true, weights: { Pace: 10 } };

    const reset = resetToBaseline([edited]);
    expect(reset).toHaveLength(88);
    const after = reset.find((r) => r.id === first.id)!;
    expect(after.weights).toEqual(first.weights);
    expect(after.preferred).toBe(true);
    expect(reset.filter((r) => r.preferred).map((r) => r.id)).toEqual([first.id]);
  });

  it('resetToBaseline_DropsPreferred_WhenRoleNoLongerInBaseline', () => {
    const gone: StoredRole = { ...striker, id: 'not-in-baseline', preferred: true };
    const reset = resetToBaseline([gone]);
    expect(reset.some((r) => r.id === 'not-in-baseline')).toBe(false);
    expect(reset.some((r) => r.preferred)).toBe(false);
  });
});

describe('attrsForRole', () => {
  it('attrsForRole_ReturnsOutfieldSet_ForOutfieldRole', () => {
    expect(attrsForRole(striker)).toBe(OUTFIELD_ATTRS);
    expect(OUTFIELD_ATTRS).toHaveLength(36);
  });

  it('attrsForRole_ReturnsGoalkeeperSet_ForGoalkeeperRole', () => {
    expect(attrsForRole(keeper)).toBe(GOALKEEPER_ATTRS);
    expect(GOALKEEPER_ATTRS).toHaveLength(35);
  });
});

describe('rolesProblems', () => {
  it('rolesProblems_ReturnsEmpty_WhenRolesValid', () => {
    expect(rolesProblems([striker, keeper])).toEqual([]);
  });

  it('rolesProblems_Reports_WhenNotAList', () => {
    expect(rolesProblems({})).toEqual(['roles must be a list']);
  });

  it('rolesProblems_Reports_WhenWeightNotWhole1To10', () => {
    for (const bad of [0, 11, 2.5, -1, '3']) {
      const role = { ...striker, weights: { Finishing: bad } };
      expect(rolesProblems([role])).toEqual(['Poacher (ip-st): Finishing must be a whole number from 1 to 10']);
    }
  });

  it('rolesProblems_Reports_WhenAttributeNotAllowedForRole', () => {
    expect(rolesProblems([{ ...striker, weights: { Reflexes: 3 } }])).toEqual([
      'Poacher (ip-st): Reflexes is not used by outfield roles',
    ]);
    expect(rolesProblems([{ ...keeper, weights: { Finishing: 3 } }])).toEqual([
      'Goalkeeper (op-gk): Finishing is not used by goalkeeper roles',
    ]);
    expect(rolesProblems([{ ...striker, weights: { Speed: 3 } }])).toEqual(['Poacher (ip-st): Speed is not an attribute']);
  });

  it('rolesProblems_Reports_WhenRoleHasNoWeights', () => {
    expect(rolesProblems([{ ...striker, weights: {} }])).toEqual(['Poacher (ip-st): needs at least one weighted attribute']);
  });

  it('rolesProblems_Reports_WhenIdRepeatedOrBlank', () => {
    expect(rolesProblems([striker, { ...striker }])).toEqual(['Poacher (ip-st): id is used more than once']);
    expect(rolesProblems([{ ...striker, id: '' }])).toEqual(['Poacher (): id must be a non-empty text']);
  });

  it('rolesProblems_Reports_WhenPhaseOrPreferredInvalid', () => {
    const bad = { ...striker, phase: 'Sideways', preferred: 'yes' };
    expect(rolesProblems([bad])).toEqual([
      'Poacher (ip-st): phase Sideways is not allowed',
      'Poacher (ip-st): preferred must be true or false',
    ]);
  });
});

describe('role edits', () => {
  it('setWeight_ChangesOnlyThatRole', () => {
    const next = setWeight([striker, keeper], 'ip-st', 'Finishing', 7);
    expect(next[0]!.weights).toEqual({ Finishing: 7, Pace: 2 });
    expect(next[1]).toBe(keeper);
    expect(striker.weights.Finishing).toBe(3);
  });

  it('setWeight_AddsAttribute_WhenNotWeightedYet', () => {
    const next = setWeight([striker], 'ip-st', 'Heading', DEFAULT_NEW_WEIGHT);
    expect(next[0]!.weights).toEqual({ Finishing: 3, Pace: 2, Heading: 3 });
  });

  it('removeWeight_RemovesTheAttribute', () => {
    expect(removeWeight([striker], 'ip-st', 'Pace')[0]!.weights).toEqual({ Finishing: 3 });
  });

  it('setPreferred_SetsTheTick', () => {
    const next = setPreferred([striker, keeper], 'ip-st', true);
    expect(next.map((r) => r.preferred)).toEqual([true, true]);
  });

  it('roleEdits_Throw_WhenRoleUnknown', () => {
    expect(() => setWeight([striker], 'nope', 'Pace', 3)).toThrow('That role does not exist.');
    expect(() => removeWeight([striker], 'nope', 'Pace')).toThrow('That role does not exist.');
    expect(() => setPreferred([striker], 'nope', true)).toThrow('That role does not exist.');
  });
});

describe('readablePreferred', () => {
  it('readablePreferred_KeepsTicksOfEntriesWithAnId', () => {
    const raw = [
      { id: 'a', preferred: true, weights: 'broken' },
      { id: 'b', preferred: false },
      { id: 'c', preferred: 'yes' },
      { preferred: true },
      'not a role',
    ];
    expect(readablePreferred(raw)).toEqual([{ id: 'a', preferred: true }]);
  });

  it('readablePreferred_ReturnsEmpty_WhenNotAList', () => {
    expect(readablePreferred({ roles: 1 })).toEqual([]);
    expect(readablePreferred(undefined)).toEqual([]);
  });
});

describe('describeProblems', () => {
  it('describeProblems_JoinsUpToThree', () => {
    expect(describeProblems(['a', 'b', 'c'])).toBe('a; b; c');
  });

  it('describeProblems_CountsTheRest_WhenMoreThanThree', () => {
    expect(describeProblems(['a', 'b', 'c', 'd', 'e'])).toBe('a; b; c; and 2 more');
  });
});