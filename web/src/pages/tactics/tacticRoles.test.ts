import { describe, expect, it } from 'vitest';
import { baselineRoles } from '../../data/roleConfig';
import { tacticRoleGroups } from './tacticRoles';

const roles = baselineRoles();

describe('tacticRoleGroups', () => {
  it('tacticRoleGroups_ListsOutfieldCategoriesThenGoalkeepers_ForThePhase', () => {
    for (const phase of ['InPossession', 'OutPossession'] as const) {
      const groups = tacticRoleGroups(roles, phase);
      expect(groups.at(-1)!.heading).toBe('Goalkeepers');
      const listed = groups.flatMap((g) => g.roles);
      expect(listed.every((r) => r.phase === phase)).toBe(true);
      expect(listed).toHaveLength(roles.filter((r) => r.phase === phase).length);
    }
  });

  it('tacticRoleGroups_PutsOnlyGoalkeeperRolesUnderGoalkeepers', () => {
    const keepers = tacticRoleGroups(roles, 'InPossession').at(-1)!;
    expect(keepers.roles.every((r) => r.category === 'Goalkeeper')).toBe(true);
    expect(tacticRoleGroups(roles, 'InPossession').slice(0, -1).some((g) => g.roles.some((r) => r.category === 'Goalkeeper'))).toBe(false);
  });
});
