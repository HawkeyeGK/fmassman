import type { AttrKey } from '../../calc/attrs';
import { categoryRank } from '../../calc/categories';
import { GOALKEEPER_CATEGORY } from '../../calc/roleFit';
import { MAX_WEIGHT, MIN_WEIGHT, attrsForRole } from '../../data/roleConfig';
import type { StoredRole } from '../../data/types';

// What the Roles page lists, kept apart from the page so it can be tested as plain functions.

/** The page's switch: outfield roles in possession, out of possession, or goalkeeper roles of both phases. */
export type RoleView = 'in' | 'out' | 'goalkeepers';

export interface RoleGroup {
  heading: string;
  roles: StoredRole[];
}

function byName(a: StoredRole, b: StoredRole): number {
  return a.name.localeCompare(b.name);
}

/** The roles the view shows, grouped under headings, each group sorted by name. */
export function roleGroups(roles: readonly StoredRole[], view: RoleView): RoleGroup[] {
  if (view === 'goalkeepers') {
    const keepers = roles.filter((r) => r.category === GOALKEEPER_CATEGORY);
    return [
      { heading: 'In possession', roles: keepers.filter((r) => r.phase === 'InPossession').sort(byName) },
      { heading: 'Out of possession', roles: keepers.filter((r) => r.phase === 'OutPossession').sort(byName) },
    ].filter((g) => g.roles.length > 0);
  }
  const phase = view === 'in' ? 'InPossession' : 'OutPossession';
  const groups = new Map<string, StoredRole[]>();
  for (const r of roles) {
    if (r.phase !== phase || r.category === GOALKEEPER_CATEGORY) continue;
    const list = groups.get(r.category) ?? [];
    list.push(r);
    groups.set(r.category, list);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => categoryRank(a) - categoryRank(b) || a.localeCompare(b))
    .map(([heading, list]) => ({ heading, roles: list.sort(byName) }));
}

/** The role's weighted attributes, in the order of its attribute set (goalkeeping first for goalkeeper roles). */
export function weightedAttrs(role: StoredRole): [AttrKey, number][] {
  return attrsForRole(role).flatMap((key) => {
    const weight = role.weights[key];
    return weight === undefined ? [] : [[key, weight] as [AttrKey, number]];
  });
}

/** The attributes the role can still add, in the same order. */
export function addableAttrs(role: StoredRole): AttrKey[] {
  return attrsForRole(role).filter((key) => role.weights[key] === undefined);
}

/** The typed weight as a whole number within the allowed range, or null. */
export function parseWeight(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return n >= MIN_WEIGHT && n <= MAX_WEIGHT ? n : null;
}
