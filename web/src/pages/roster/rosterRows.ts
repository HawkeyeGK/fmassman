import { derived, totalAttributes, type Derived, type Total } from '../../calc/derived';
import { roleFits, type Role } from '../../calc/roleFit';
import type { Score } from '../../calc/score';
import { splitName } from '../../calc/names';
import type { Money, Player } from '../../data/types';

// One Roster row per player: what the table shows and sorts by (docs/FM27-DESIGN.md section 1;
// owner decisions, 2026-12-03). Scores are worked out here from the attributes and roles, never
// stored.

export interface BestRole {
  name: string;
  score: Score;
  /** False when no preferred role applies, so this is the best of every role. */
  preferred: boolean;
}

export interface RosterRow {
  player: Player;
  sortName: string;
  groupCode: string | null;
  value: string;
  valueSort: number;
  salary: string;
  salarySort: number;
  expires: string;
  expiresSort: string;
  expiresSoon: boolean;
  derived: Derived;
  total: Total;
  bestIn: BestRole | null;
  bestOut: BestRole | null;
}

const GROUP_CODES: Record<string, string> = {
  Goalkeeper: 'GK',
  'Center Back': 'CB',
  'Full Back': 'FB',
  'Wing Back': 'WB',
  'Defensive Midfield': 'DM',
  'Central Midfield': 'CM',
  'Outside Midfield': 'OM',
  'Attacking Midfield': 'AM',
  Wing: 'W',
  Striker: 'ST',
};

/** The badge code for a position group, or null for no group or one not in the list. */
export function groupCode(group: string | null): string | null {
  return group === null ? null : (GROUP_CODES[group] ?? null);
}

function trimmed(n: number, decimals: number): string {
  return String(Number(n.toFixed(decimals)));
}

/** A whole-dollar amount the way the game writes it: $950, $23.5K, $12.34M. */
export function formatMoney(amount: number): string {
  // An amount that rounds to 1000K is written in M instead.
  if (amount >= 1_000_000 || Number((amount / 1_000).toFixed(1)) >= 1_000) return `$${trimmed(amount / 1_000_000, 2)}M`;
  if (amount >= 1_000) return `$${trimmed(amount / 1_000, 1)}K`;
  return `$${amount}`;
}

export function moneyText(money: Money | 'none' | 'notForSale' | undefined): string {
  if (money === undefined) return '';
  if (money === 'notForSale') return 'Not for Sale';
  if (money === 'none') return 'N/A';
  return money.lo === money.hi ? formatMoney(money.lo) : `${formatMoney(money.lo)}–${formatMoney(money.hi)}`;
}

/** Sorts by the top of the range; Not for Sale above every amount, N/A below $0, and blank lowest (owner, 2026-12-02 and 2026-12-03). */
export function valueSortKey(money: Money | 'none' | 'notForSale' | undefined): number {
  if (money === undefined) return -2;
  if (money === 'notForSale') return Number.POSITIVE_INFINITY;
  if (money === 'none') return -1;
  return money.hi;
}

/** "last, first" in lower case, so the table sorts by last name (BUSINESS-RULES section 2). */
export function sortName(name: string): string {
  const { first, last } = splitName(name);
  return (first === '' ? last : `${last}, ${first}`).toLowerCase();
}

const NAME_ORDER = new Intl.Collator('en', { sensitivity: 'base' });

/** Compares sort names alphabetically, ignoring accents and capitals, so "Ødegaard" sorts with the Os. */
export function compareNames(a: string, b: string): number {
  return NAME_ORDER.compare(a, b);
}

/** An ISO date in the game's US format, for example 6/30/2029. Read from the text, so no time zone shifts it. */
export function usDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${m}/${d}/${y}`;
}

/** True when the contract ends within a year of the in-game date, or has already ended (FM27-DESIGN section 7.1). */
export function expiresSoon(expires: string | 'none' | undefined, gameDate: string): boolean {
  if (expires === undefined || expires === 'none') return false;
  const yearOn = `${String(Number(gameDate.slice(0, 4)) + 1).padStart(4, '0')}${gameDate.slice(4)}`;
  return expires <= yearOn;
}

/**
 * The player's best role in the phase among the preferred roles (owner decision, 2026-12-03).
 * When no preferred role applies to the player in that phase, every role counts, and the result
 * says so, so the page can mark it.
 */
function best(player: Player, roles: readonly Role[], preferredIds: ReadonlySet<string>, phase: Role['phase']): BestRole | null {
  const fits = roleFits(player.attrs, player.isGoalkeeper, roles, phase);
  const pick = fits.find((f) => preferredIds.has(f.roleId));
  const top = pick ?? fits[0];
  return top ? { name: top.roleName, score: top.score, preferred: pick !== undefined } : null;
}

/**
 * The row for a player. preferredIds are the preferred roles' ids. lastGameDate is the save's
 * latest import date, used for contract expiry; without one the player's own date is used.
 */
export function rosterRow(
  player: Player,
  roles: readonly Role[] | null,
  preferredIds: ReadonlySet<string>,
  lastGameDate: string | undefined,
): RosterRow {
  const expires = player.contractExpires;
  return {
    player,
    sortName: sortName(player.name),
    groupCode: groupCode(player.positionGroup),
    value: moneyText(player.transferValue),
    valueSort: valueSortKey(player.transferValue),
    salary: moneyText(player.salary),
    salarySort: valueSortKey(player.salary),
    expires: expires === undefined ? '' : expires === 'none' ? 'N/A' : usDate(expires),
    // No contract sorts after every date.
    expiresSort: expires === undefined || expires === 'none' ? '9999-99-99' : expires,
    expiresSoon: expiresSoon(expires, lastGameDate ?? player.gameDate),
    derived: derived(player.attrs),
    total: totalAttributes(player.attrs, player.isGoalkeeper),
    bestIn: roles ? best(player, roles, preferredIds, 'InPossession') : null,
    bestOut: roles ? best(player, roles, preferredIds, 'OutPossession') : null,
  };
}
