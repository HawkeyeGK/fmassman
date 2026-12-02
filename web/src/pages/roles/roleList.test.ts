import { describe, expect, it } from 'vitest';
import { baselineRoles } from '../../data/roleConfig';
import type { StoredRole } from '../../data/types';
import { addableAttrs, parseWeight, roleGroups, weightedAttrs } from './roleList';

const roles = baselineRoles();

describe('roleGroups', () => {
  it('roleGroups_ListsOutfieldCategoriesInOrder_ForInPossession', () => {
    const groups = roleGroups(roles, 'in');
    expect(groups.map((g) => g.heading)).toEqual([
      'Center Back', 'Full Back', 'Wing Back', 'Defensive Midfield', 'Central Midfield',
      'Attacking Midfield', 'Outside Midfield', 'Wing', 'Striker',
    ]);
    for (const g of groups) {
      expect(g.roles.every((r) => r.phase === 'InPossession' && r.category === g.heading)).toBe(true);
      const names = g.roles.map((r) => r.name);
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    }
    expect(groups.flatMap((g) => g.roles)).toHaveLength(46);
  });

  it('roleGroups_ListsOnlyOutPossessionOutfieldRoles_ForOut', () => {
    const all = roleGroups(roles, 'out').flatMap((g) => g.roles);
    expect(all).toHaveLength(36);
    expect(all.every((r) => r.phase === 'OutPossession' && r.category !== 'Goalkeeper')).toBe(true);
  });

  it('roleGroups_GroupsGoalkeeperRolesByPhase_ForGoalkeepers', () => {
    const groups = roleGroups(roles, 'goalkeepers');
    expect(groups.map((g) => g.heading)).toEqual(['In possession', 'Out of possession']);
    expect(groups.map((g) => g.roles.length)).toEqual([3, 3]);
    expect(groups.flatMap((g) => g.roles).every((r) => r.category === 'Goalkeeper')).toBe(true);
  });
});

const role: StoredRole = {
  id: 'r', name: 'R', category: 'Striker', phase: 'InPossession', preferred: false,
  weights: { Pace: 2, Finishing: 3, Composure: 3 },
};

describe('weightedAttrs', () => {
  it('weightedAttrs_ListsInGameOrder', () => {
    expect(weightedAttrs(role)).toEqual([['Finishing', 3], ['Composure', 3], ['Pace', 2]]);
  });
});

describe('addableAttrs', () => {
  it('addableAttrs_OffersRoleSetWithoutWeightedOnes', () => {
    const offered = addableAttrs(role);
    expect(offered).toHaveLength(33);
    expect(offered).not.toContain('Pace');
    expect(offered).not.toContain('Reflexes');
    expect(offered[0]).toBe('Crossing');
  });

  it('addableAttrs_OffersGoalkeeperSet_ForGoalkeeperRole', () => {
    const offered = addableAttrs({ ...role, category: 'Goalkeeper', weights: { Reflexes: 3 } });
    expect(offered).toHaveLength(34);
    expect(offered).toContain('Handling');
    expect(offered).not.toContain('Finishing');
  });
});

describe('parseWeight', () => {
  it('parseWeight_ReturnsWholeNumber1To10', () => {
    expect(parseWeight('1')).toBe(1);
    expect(parseWeight(' 10 ')).toBe(10);
  });

  it('parseWeight_ReturnsNull_WhenNotWhole1To10', () => {
    for (const bad of ['', '0', '11', '2.5', '-1', 'abc', '1e1']) expect(parseWeight(bad)).toBeNull();
  });
});
