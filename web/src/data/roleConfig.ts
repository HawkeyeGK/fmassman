import { GOALKEEPER_ATTRS, OUTFIELD_ATTRS, isAttrKey, type AttrKey } from '../calc/attrs';
import { GOALKEEPER_CATEGORY, type BaselineRole, type Role } from '../calc/roleFit';
import baseline from '../calc/roles.json';
import type { StoredRole } from './types';

// The rules for the stored roles (docs/BUSINESS-RULES.md section 4), with no Firestore here:
// the baseline, Reset, the check every roles write passes, and the edits the Roles page makes.
// The security rules do not check roles (owner decision, 2026-12-02).

export const MIN_WEIGHT = 1;
export const MAX_WEIGHT = 10;
/** The weight an attribute starts with when added to a role, as in the previous version. */
export const DEFAULT_NEW_WEIGHT = 3;

/** The baseline roles.json as stored roles, none preferred. A new copy on every call. */
export function baselineRoles(): StoredRole[] {
  return (baseline as unknown as BaselineRole[]).map((r) => ({
    id: r.Id,
    name: r.Name,
    category: r.Category,
    phase: r.Phase as StoredRole['phase'],
    preferred: false,
    weights: { ...r.Weights } as StoredRole['weights'],
  }));
}

/** Stored roles in the shape the role-fit calculation takes. */
export function toCalcRoles(roles: readonly StoredRole[]): Role[] {
  return roles.map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    phase: r.phase,
    weights: Object.entries(r.weights).filter(([k]) => isAttrKey(k)) as [AttrKey, number][],
  }));
}

/** The baseline, keeping the preferred tick of every role still in it (BUSINESS-RULES section 4). */
export function resetToBaseline(current: readonly { id: string; preferred: boolean }[]): StoredRole[] {
  const preferred = new Set(current.filter((r) => r.preferred).map((r) => r.id));
  return baselineRoles().map((r) => ({ ...r, preferred: preferred.has(r.id) }));
}

function isGoalkeeperRole(role: { category: string }): boolean {
  return role.category === GOALKEEPER_CATEGORY;
}

/** The attributes a role can weight: the goalkeeper set for goalkeeper roles, the outfield set otherwise (D9). */
export function attrsForRole(role: { category: string }): readonly AttrKey[] {
  return isGoalkeeperRole(role) ? GOALKEEPER_ATTRS : OUTFIELD_ATTRS;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isWeight(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= MIN_WEIGHT && v <= MAX_WEIGHT;
}

function roleProblems(role: Record<string, unknown>): string[] {
  const problems: string[] = [];
  if (typeof role.id !== 'string' || role.id.trim() === '') problems.push('id must be a non-empty text');
  if (typeof role.name !== 'string') problems.push('name must be text');
  if (typeof role.category !== 'string') problems.push('category must be text');
  if (role.phase !== 'InPossession' && role.phase !== 'OutPossession') problems.push(`phase ${String(role.phase)} is not allowed`);
  if (typeof role.preferred !== 'boolean') problems.push('preferred must be true or false');

  const weights = role.weights;
  if (!isRecord(weights)) {
    problems.push('weights must map attributes to numbers');
    return problems;
  }
  const goalkeeper = isGoalkeeperRole({ category: String(role.category) });
  const allowed = new Set<string>(goalkeeper ? GOALKEEPER_ATTRS : OUTFIELD_ATTRS);
  const keys = Object.keys(weights);
  if (keys.length === 0) problems.push('needs at least one weighted attribute');
  for (const key of keys) {
    if (!isAttrKey(key)) problems.push(`${key} is not an attribute`);
    else if (!allowed.has(key)) problems.push(`${key} is not used by ${goalkeeper ? 'goalkeeper' : 'outfield'} roles`);
    else if (!isWeight(weights[key])) problems.push(`${key} must be a whole number from ${MIN_WEIGHT} to ${MAX_WEIGHT}`);
  }
  return problems;
}

/** Every problem with a list of roles, each starting with the role it is about; empty when the roles can be written. */
export function rolesProblems(roles: unknown): string[] {
  if (!Array.isArray(roles)) return ['roles must be a list'];
  const problems: string[] = [];
  const seen = new Set<unknown>();
  roles.forEach((role: unknown, index) => {
    if (!isRecord(role)) {
      problems.push(`role ${index + 1}: must be an object`);
      return;
    }
    const label = `${String(role.name)} (${String(role.id)})`;
    const own = roleProblems(role);
    if (seen.has(role.id)) own.unshift('id is used more than once');
    seen.add(role.id);
    for (const p of own) problems.push(`${label}: ${p}`);
  });
  return problems;
}

function changeRole(roles: readonly StoredRole[], roleId: string, change: (role: StoredRole) => StoredRole): StoredRole[] {
  if (!roles.some((r) => r.id === roleId)) throw new Error('That role does not exist.');
  return roles.map((r) => (r.id === roleId ? change(r) : r));
}

/** Sets one attribute's weight on one role, adding the attribute if the role does not weight it yet. */
export function setWeight(roles: readonly StoredRole[], roleId: string, key: AttrKey, weight: number): StoredRole[] {
  return changeRole(roles, roleId, (r) => ({ ...r, weights: { ...r.weights, [key]: weight } }));
}

export function removeWeight(roles: readonly StoredRole[], roleId: string, key: AttrKey): StoredRole[] {
  return changeRole(roles, roleId, (r) => {
    const { [key]: _removed, ...weights } = r.weights;
    return { ...r, weights };
  });
}

export function setPreferred(roles: readonly StoredRole[], roleId: string, preferred: boolean): StoredRole[] {
  return changeRole(roles, roleId, (r) => ({ ...r, preferred }));
}

/**
 * The preferred ticks that can still be read from a stored roles list that failed the check:
 * entries with a text id and preferred set to true. Used when Reset repairs a broken document.
 */
export function readablePreferred(raw: unknown): { id: string; preferred: boolean }[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry: unknown) =>
    isRecord(entry) && typeof entry.id === 'string' && entry.preferred === true ? [{ id: entry.id, preferred: true }] : [],
  );
}

/** Up to three problems joined for a message, with a count of the rest, so a badly broken list stays readable. */
export function describeProblems(problems: readonly string[]): string {
  const shown = problems.slice(0, 3).join('; ');
  return problems.length > 3 ? `${shown}; and ${problems.length - 3} more` : shown;
}