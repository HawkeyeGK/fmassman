import { ATTR_KEYS } from '../calc/attrs';
import { PLAYER_STATUSES } from './types';

// The check every player write passes before it reaches Firestore. The security rules only
// check status: a full attribute check there goes over Firestore's limit of 1000 expressions
// per request when most attributes are ranges (owner decision, 2026-12-02).

function isWhole1to20(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 20;
}

/** Why an attribute value is not a whole number or a {lo, hi} range within 1 to 20, or null when it is valid. */
export function attrProblem(value: unknown): string | null {
  if (typeof value === 'number') return isWhole1to20(value) ? null : 'must be a whole number from 1 to 20';
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return 'must be a number or a range';
  const keys = Object.keys(value);
  if (keys.length !== 2 || !('lo' in value) || !('hi' in value)) return 'a range must have only lo and hi';
  const { lo, hi } = value as { lo: unknown; hi: unknown };
  if (!isWhole1to20(lo) || !isWhole1to20(hi)) return 'a range must use whole numbers from 1 to 20';
  if (lo > hi) return 'a range must have lo no greater than hi';
  return null;
}

/** Every problem with a player's status and attributes; empty when the player can be written. */
export function playerProblems(player: { uniqueId: unknown; status: unknown; attrs: unknown }): string[] {
  const problems: string[] = [];
  // The id is also the document id, so it must be a usable path segment.
  if (typeof player.uniqueId !== 'string' || player.uniqueId.trim() === '' || player.uniqueId.includes('/')) {
    problems.push('uniqueId must be a non-empty id without "/"');
  }
  if (!(PLAYER_STATUSES as readonly unknown[]).includes(player.status)) problems.push(`status ${String(player.status)} is not allowed`);

  const attrs = player.attrs;
  if (typeof attrs !== 'object' || attrs === null || Array.isArray(attrs)) {
    problems.push('attrs must hold the 47 attributes');
    return problems;
  }
  const record = attrs as Record<string, unknown>;
  for (const key of ATTR_KEYS) {
    if (!(key in record)) problems.push(`${key} is missing`);
    else {
      const problem = attrProblem(record[key]);
      if (problem) problems.push(`${key} ${problem}`);
    }
  }
  const known = new Set<string>(ATTR_KEYS);
  for (const key of Object.keys(record)) if (!known.has(key)) problems.push(`${key} is not an attribute`);
  return problems;
}
