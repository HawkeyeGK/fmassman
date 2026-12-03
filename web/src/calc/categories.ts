// The order role categories are listed in, ported as it is from ScoutingConstants in the
// previous version (docs/FM27-DESIGN.md section 5).

// The position groups are the same ten (BUSINESS-RULES section 6).
export const CATEGORY_ORDER: readonly string[] = [
  'Goalkeeper', 'Center Back', 'Full Back', 'Wing Back', 'Defensive Midfield', 'Central Midfield',
  'Attacking Midfield', 'Outside Midfield', 'Wing', 'Striker',
];

/** The category's place in the list; 99 for a category not in it, so it sorts last. */
export function categoryRank(category: string): number {
  const rank = CATEGORY_ORDER.indexOf(category);
  return rank === -1 ? 99 : rank;
}
