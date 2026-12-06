import type { Phase } from '../calc/roleFit';
import type { Tactic } from './types';

// The tactic rules that need no Firestore (docs/BUSINESS-RULES.md section 4). A tactic has a name
// and the roles it prefers in each phase. Names are unique, ignoring case and spaces. There is no
// default tactic: each page picks its own, or none (owner decision, 2026-12-06).

/** The trimmed name with runs of spaces joined, or null when nothing is left. */
export function normalizeTacticName(raw: string): string | null {
  const name = raw.trim().replace(/\s+/g, ' ');
  return name === '' ? null : name;
}

function nameKey(name: string): string {
  return (normalizeTacticName(name) ?? '').toLowerCase();
}

function checkedName(tactics: readonly Tactic[], raw: string, exceptId?: string): string {
  const name = normalizeTacticName(raw);
  if (name === null) throw new Error('A tactic needs a name.');
  const clash = tactics.find((t) => t.id !== exceptId && nameKey(t.name) === nameKey(name));
  if (clash) throw new Error(`There is already a tactic called ${clash.name}.`);
  return name;
}

function findTactic(tactics: readonly Tactic[], id: string): Tactic {
  const tactic = tactics.find((t) => t.id === id);
  if (!tactic) throw new Error('That tactic does not exist.');
  return tactic;
}

function replaced(tactics: readonly Tactic[], tactic: Tactic): Tactic[] {
  return tactics.map((t) => (t.id === tactic.id ? tactic : t));
}

/**
 * The ids of the roles a tactic prefers, both phases together. Every reader of "preferred roles"
 * uses this (BUSINESS-RULES section 4). Empty for no tactic (null) and for an id that no longer
 * exists, so a deleted tactic behaves as No tactic.
 */
export function preferredRoleIds(tactics: readonly Tactic[], tacticId: string | null): ReadonlySet<string> {
  const tactic = tacticId === null ? undefined : tactics.find((t) => t.id === tacticId);
  return new Set(tactic ? [...tactic.inRoles, ...tactic.outRoles] : []);
}

/** Adds a tactic with no roles, after the others. */
export function addTactic(tactics: readonly Tactic[], rawName: string, id: string = crypto.randomUUID()): Tactic[] {
  const name = checkedName(tactics, rawName);
  return [...tactics, { id, name, inRoles: [], outRoles: [] }];
}

export function renameTactic(tactics: readonly Tactic[], id: string, rawName: string): Tactic[] {
  const tactic = findTactic(tactics, id);
  return replaced(tactics, { ...tactic, name: checkedName(tactics, rawName, id) });
}

/** A copy named "<name> copy" (then "copy 2", ...), with the same roles, after the others. */
export function duplicateTactic(tactics: readonly Tactic[], id: string, newId: string = crypto.randomUUID()): Tactic[] {
  const source = findTactic(tactics, id);
  const taken = new Set(tactics.map((t) => nameKey(t.name)));
  let name = `${source.name} copy`;
  for (let n = 2; taken.has(nameKey(name)); n++) name = `${source.name} copy ${n}`;
  return [...tactics, { id: newId, name, inRoles: [...source.inRoles], outRoles: [...source.outRoles] }];
}

/** Removes a tactic. Pages that had it chosen fall back to No tactic. */
export function deleteTactic(tactics: readonly Tactic[], id: string): Tactic[] {
  findTactic(tactics, id);
  return tactics.filter((t) => t.id !== id);
}

/** Adds or removes one role in one phase of a tactic. Adding a role already there changes nothing. */
export function setTacticRole(tactics: readonly Tactic[], id: string, phase: Phase, roleId: string, on: boolean): Tactic[] {
  const tactic = findTactic(tactics, id);
  const key = phase === 'InPossession' ? 'inRoles' : 'outRoles';
  const rest = tactic[key].filter((r) => r !== roleId);
  return replaced(tactics, { ...tactic, [key]: on ? [...rest, roleId] : rest });
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function roleListProblem(value: unknown, label: string): string | null {
  if (!Array.isArray(value) || value.some((r) => typeof r !== 'string' || r === '')) return `${label} must be a list of role ids`;
  if (new Set(value).size !== value.length) return `${label} lists a role more than once`;
  return null;
}

/** Every problem with a list of tactics, each starting with the tactic it is about; empty when it can be written. */
export function tacticsProblems(tactics: unknown): string[] {
  if (!Array.isArray(tactics)) return ['tactics must be a list'];
  const problems: string[] = [];
  const ids = new Set<unknown>();
  const names = new Set<string>();
  tactics.forEach((t: unknown, index) => {
    if (!isRecord(t)) {
      problems.push(`tactic ${index + 1}: must be an object`);
      return;
    }
    const label = `${String(t.name)} (${String(t.id)})`;
    const own: string[] = [];
    if (typeof t.id !== 'string' || t.id.trim() === '') own.push('id must be a non-empty text');
    else if (ids.has(t.id)) own.push('id is used more than once');
    ids.add(t.id);
    if (typeof t.name !== 'string' || normalizeTacticName(t.name) === null) own.push('name must be text');
    else if (names.has(nameKey(t.name))) own.push('name is used more than once');
    else names.add(nameKey(t.name));
    for (const key of ['inRoles', 'outRoles'] as const) {
      const p = roleListProblem(t[key], key);
      if (p) own.push(p);
    }
    for (const p of own) problems.push(`${label}: ${p}`);
  });
  return problems;
}
