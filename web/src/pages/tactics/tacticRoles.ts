import type { Phase } from '../../calc/roleFit';
import type { StoredRole } from '../../data/types';
import { roleGroups, type RoleGroup } from '../roles/roleList';

/**
 * The roles a tactic's checklist for a phase offers, grouped as the Roles page groups them: the
 * outfield categories in category order, then the goalkeeper roles of that phase.
 */
export function tacticRoleGroups(roles: readonly StoredRole[], phase: Phase): RoleGroup[] {
  const outfield = roleGroups(roles, phase === 'InPossession' ? 'in' : 'out');
  const keepers = roleGroups(roles, 'goalkeepers').filter((g) => g.heading === (phase === 'InPossession' ? 'In possession' : 'Out of possession'));
  return [...outfield, ...keepers.map((g) => ({ ...g, heading: 'Goalkeepers' }))];
}
