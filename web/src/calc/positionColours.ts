// The colour a player shows for the positions they can play (docs/UI-DESIGN.md, position colours).
// Each game position maps to a colour category; the player's categories pick one of 17 colours.
// Plain TypeScript, no Firebase or React.

export type ColourCategory = 'GK' | 'CB' | 'OB' | 'DM' | 'CM' | 'AM' | 'W' | 'CF';

const CATEGORY_NAMES: Record<ColourCategory, string> = {
  GK: 'Goalkeeper',
  CB: 'Center back',
  OB: 'Outside back',
  DM: 'Defensive midfield',
  CM: 'Central midfield',
  AM: 'Attacking midfield',
  W: 'Wing',
  CF: 'Center forward',
};

// Assumptions the owner accepted: wing backs count as outside backs, and wide midfielders as wings.
const CATEGORY_OF: Record<string, ColourCategory> = {
  GK: 'GK',
  'D (C)': 'CB',
  'D (L)': 'OB',
  'D (R)': 'OB',
  'WB (L)': 'OB',
  'WB (R)': 'OB',
  DM: 'DM',
  'M (C)': 'CM',
  'AM (C)': 'AM',
  'AM (L)': 'W',
  'AM (R)': 'W',
  'M (L)': 'W',
  'M (R)': 'W',
  'ST (C)': 'CF',
};

/** The colour category of one game position such as `D (C)`, or null when it has none. */
export function colourCategoryOf(position: string): ColourCategory | null {
  return CATEGORY_OF[position] ?? null;
}

/** The owner's typical combos, in priority order for ties. */
const COMBOS: readonly (readonly ColourCategory[])[] = [
  ['CF', 'AM', 'W'],
  ['CM', 'DM', 'AM'],
  ['CB', 'DM'],
  ['CB', 'OB'],
  ['OB', 'W'],
  ['CM', 'DM'],
  ['AM', 'CM'],
  ['CF', 'W'],
  ['CF', 'AM'],
];

export interface ComboColour {
  code: string;
  background: string;
  /** Text on the colour. */
  color: string;
}

const DARK = '#0f172a';
const LIGHT = '#ffffff';

/** The approved palette (owner, 2026-12-06), in the order the override select lists it. */
export const COMBO_COLOURS: readonly ComboColour[] = [
  { code: 'GK', background: '#64748b', color: LIGHT },
  { code: 'CB', background: '#3b82f6', color: DARK },
  { code: 'CB/OB', background: '#7dc0fb', color: DARK },
  { code: 'OB', background: '#cfeafe', color: DARK },
  { code: 'OB/W', background: '#d9f99d', color: DARK },
  { code: 'CB/DM', background: '#166534', color: LIGHT },
  { code: 'DM', background: '#0f766e', color: LIGHT },
  { code: 'CM/DM', background: '#2dd4bf', color: DARK },
  { code: 'CM', background: '#4ade80', color: DARK },
  { code: 'CM/DM/AM', background: '#65a30d', color: DARK },
  { code: 'AM/CM', background: '#a3e635', color: DARK },
  { code: 'AM', background: '#fb923c', color: DARK },
  { code: 'W', background: '#facc15', color: DARK },
  { code: 'CF/W', background: '#f9a8d4', color: DARK },
  { code: 'CF/AM', background: '#ea580c', color: DARK },
  { code: 'CF/AM/W', background: '#c084fc', color: DARK },
  { code: 'CF', background: '#f87171', color: DARK },
];

const BY_CODE = new Map(COMBO_COLOURS.map((c) => [c.code, c]));

/** The colour for a combo code, or null when the code is not one of the 17. */
export function comboColour(code: string): ComboColour | null {
  return BY_CODE.get(code) ?? null;
}

/** For the hover title, for example "CB/DM: Center back, Defensive midfield". */
export function comboTitle(code: string): string {
  const names = code.split('/').map((c) => CATEGORY_NAMES[c as ColourCategory] ?? c);
  return `${code}: ${names.join(', ')}`;
}

/**
 * The combo code for a player from the game's positions: the largest listed combo that includes
 * the category of Best Pos and whose categories the player fully covers (the first in priority
 * order wins a tie); else the category of Best Pos alone. null when Best Pos has no category.
 */
export function comboCodeOf(bestPos: string, positionList: readonly string[]): string | null {
  const best = colourCategoryOf(bestPos);
  if (best === null) return null;
  const covered = new Set<ColourCategory>([best]);
  for (const p of positionList) {
    const c = colourCategoryOf(p);
    if (c !== null) covered.add(c);
  }
  let pick: readonly ColourCategory[] | null = null;
  for (const combo of COMBOS) {
    if (!combo.includes(best) || !combo.every((c) => covered.has(c))) continue;
    if (pick === null || combo.length > pick.length) pick = combo;
  }
  return pick === null ? best : pick.join('/');
}

/** The owner's override when it is one of the 17 codes, else the code from the game's positions. */
export function playerComboCode(player: {
  bestPos: string;
  positionList: readonly string[];
  colourCombo?: string | null;
}): string | null {
  if (player.colourCombo != null && BY_CODE.has(player.colourCombo)) return player.colourCombo;
  return comboCodeOf(player.bestPos, player.positionList);
}
