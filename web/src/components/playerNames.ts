import { splitName } from '../calc/names';

// How player names sort and which group badge they carry, shared by the player tables.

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

/** "last, first" in lower case, so tables sort by last name (BUSINESS-RULES section 2). */
export function sortName(name: string): string {
  const { first, last } = splitName(name);
  return (first === '' ? last : `${last}, ${first}`).toLowerCase();
}

const NAME_ORDER = new Intl.Collator('en', { sensitivity: 'base' });

/** Compares sort names alphabetically, ignoring accents and capitals, so "Ødegaard" sorts with the Os. */
export function compareNames(a: string, b: string): number {
  return NAME_ORDER.compare(a, b);
}
