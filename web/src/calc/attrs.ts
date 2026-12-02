// The 47 attributes, their stored form, and the value used in calculations
// (docs/BUSINESS-RULES.md sections 2 and 3, docs/FM27-DESIGN.md sections 2 and 5).
// Keys match the attribute names in roles.json.

export const TECHNICAL = [
  'Crossing', 'Dribbling', 'Finishing', 'FirstTouch', 'Heading',
  'LongShots', 'Marking', 'Passing', 'Tackling', 'Technique',
] as const;
export const SET_PIECES = ['Corners', 'FreeKickTaking', 'LongThrows', 'PenaltyTaking'] as const;
export const MENTAL = [
  'Aggression', 'Anticipation', 'Bravery', 'Composure', 'Concentration', 'Decisions', 'Determination',
  'Flair', 'Leadership', 'OffTheBall', 'Positioning', 'Teamwork', 'Vision', 'WorkRate',
] as const;
export const PHYSICAL = [
  'Acceleration', 'Agility', 'Balance', 'JumpingReach', 'NaturalFitness', 'Pace', 'Stamina', 'Strength',
] as const;
export const GOALKEEPING = [
  'AerialReach', 'CommandOfArea', 'Communication', 'Eccentricity', 'Handling', 'Kicking',
  'OneOnOnes', 'Punching', 'Reflexes', 'RushingOut', 'Throwing',
] as const;

export const ATTR_KEYS = [...TECHNICAL, ...SET_PIECES, ...MENTAL, ...PHYSICAL, ...GOALKEEPING] as const;

export type AttrKey = (typeof ATTR_KEYS)[number];

/** The 36 non-goalkeeping attributes: what outfield players are totalled on and outfield roles weight (D9). */
export const OUTFIELD_ATTRS: readonly AttrKey[] = [...TECHNICAL, ...SET_PIECES, ...MENTAL, ...PHYSICAL];

/** The 35 goalkeeper attributes: goalkeeping, First Touch, Passing, mental and physical (D9). */
export const GOALKEEPER_ATTRS: readonly AttrKey[] = [...GOALKEEPING, 'FirstTouch', 'Passing', ...MENTAL, ...PHYSICAL];

/** The attribute's name for display: its key with the words split, as the export headers show it. */
export function attrLabel(key: AttrKey): string {
  return key.replace(/([a-z])([A-Z])/g, '$1 $2');
}

/** A number when the game shows the attribute exactly; a range otherwise. Unknown is 1-20. */
export type Attr = number | { lo: number; hi: number };

export type Attrs = Record<AttrKey, Attr>;

export const UNKNOWN: Attr = { lo: 1, hi: 20 };

export function isAttrKey(key: string): key is AttrKey {
  return (ATTR_KEYS as readonly string[]).includes(key);
}

/** The value used in calculations: exact as it is, a range's midpoint rounded down. */
export function valueOf(attr: Attr): number {
  return typeof attr === 'number' ? attr : Math.floor((attr.lo + attr.hi) / 2);
}

export function lowOf(attr: Attr): number {
  return typeof attr === 'number' ? attr : attr.lo;
}

export function highOf(attr: Attr): number {
  return typeof attr === 'number' ? attr : attr.hi;
}

/** 1 for an exact value, 1 - width / 19 for a range, so 0 for unknown. */
export function certaintyOf(attr: Attr): number {
  return typeof attr === 'number' ? 1 : 1 - (attr.hi - attr.lo) / 19;
}
