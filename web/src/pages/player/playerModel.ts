import { GOALKEEPING, MENTAL, PHYSICAL, SET_PIECES, TECHNICAL, attrLabel, type Attr, type AttrKey } from '../../calc/attrs';
import { categoryRank } from '../../calc/categories';
import { heatScale, type HeatScale } from '../../calc/heatmap';
import { roleFits, type Phase } from '../../calc/roleFit';
import type { Score } from '../../calc/score';
import { toCalcRoles } from '../../data/roleConfig';
import type { Player, StoredRole, TagWithId } from '../../data/types';

// What Player Details shows besides the Roster's profile row: the attributes in the game's
// layout, the role grid and its colours (docs/FM27-DESIGN.md sections 1 and 7.1; owner
// decisions, 2026-12-03).

export interface AttrSection {
  title: string;
  keys: AttrKey[];
}

function byLabel(keys: readonly AttrKey[]): AttrKey[] {
  return [...keys].sort((a, b) => attrLabel(a).localeCompare(attrLabel(b)));
}

/**
 * The attribute groups as the game lays them out, each in alphabetical order. Outfield players
 * have Technical (set pieces included), Mental and Physical; goalkeepers have Goalkeeping (with
 * First Touch and Passing), Mental and Physical. The attributes the game does not show for the
 * player's kind are left out.
 */
export function attrSections(isGoalkeeper: boolean): AttrSection[] {
  const first = isGoalkeeper
    ? { title: 'Goalkeeping', keys: byLabel([...GOALKEEPING, 'FirstTouch', 'Passing']) }
    : { title: 'Technical', keys: byLabel([...TECHNICAL, ...SET_PIECES]) };
  return [first, { title: 'Mental', keys: byLabel(MENTAL) }, { title: 'Physical', keys: byLabel(PHYSICAL) }];
}

export interface AttrDisplay {
  text: string;
  kind: 'exact' | 'range' | 'unknown';
}

/** Exact values as they are, ranges as the range, unknowns as a dash; never the derived value (section 7.1). */
export function attrDisplay(attr: Attr): AttrDisplay {
  if (typeof attr === 'number') return { text: String(attr), kind: 'exact' };
  if (attr.lo === 1 && attr.hi === 20) return { text: '–', kind: 'unknown' };
  return { text: `${attr.lo}–${attr.hi}`, kind: 'range' };
}

/**
 * The tags offered in the settings panel, in display order: every unarchived tag, plus any
 * archived tag the player still has, so it can be removed (BUSINESS-RULES section 5; owner
 * decision, 2026-12-03).
 */
export function tagsShown(tags: readonly TagWithId[], player: Pick<Player, 'tagIds'>): TagWithId[] {
  return tags.filter((t) => !t.isArchived || player.tagIds.includes(t.id));
}

/** Height in feet and inches, as the game shows it: 76 is 6'4". */
export function heightText(inches: number | undefined): string {
  if (inches === undefined) return '';
  return `${Math.floor(inches / 12)}'${inches % 12}"`;
}

export interface GridCell {
  id: string;
  name: string;
  score: Score;
  preferred: boolean;
}

export interface GridRow {
  category: string;
  cells: GridCell[];
}

/**
 * The player's score for every role of the phase that applies to them, one row per category in
 * category order, roles by name within it. Goalkeepers get only the Goalkeeper row, and outfield
 * players every other row (BUSINESS-RULES section 3).
 */
export function gridRows(player: Player, roles: readonly StoredRole[], phase: Phase): GridRow[] {
  const preferred = new Set(roles.filter((r) => r.preferred).map((r) => r.id));
  const byCategory = new Map<string, GridCell[]>();
  for (const fit of roleFits(player.attrs, player.isGoalkeeper, toCalcRoles(roles), phase)) {
    const cells = byCategory.get(fit.category) ?? [];
    cells.push({ id: fit.roleId, name: fit.roleName, score: fit.score, preferred: preferred.has(fit.roleId) });
    byCategory.set(fit.category, cells);
  }
  return [...byCategory]
    .sort(([a], [b]) => categoryRank(a) - categoryRank(b))
    .map(([category, cells]) => ({ category, cells: cells.sort((a, b) => a.name.localeCompare(b.name)) }));
}

/**
 * The colour scale for the grid: every score in the phase of the Roster players of the viewed
 * player's kind (outfield or goalkeeper), so a shortlisted player is coloured against the squad
 * (owner decision, 2026-12-03). With no such Roster player, the viewed player's own scores set it.
 */
export function colourScale(players: Iterable<Player>, viewed: Player, roles: readonly StoredRole[], phase: Phase): HeatScale {
  const calc = toCalcRoles(roles);
  const scoresOf = (p: Player) => roleFits(p.attrs, p.isGoalkeeper, calc, phase).map((f) => f.score.value);
  const pool = [...players].filter((p) => p.status === 'roster' && p.isGoalkeeper === viewed.isGoalkeeper);
  return heatScale(pool.length > 0 ? pool.flatMap(scoresOf) : scoresOf(viewed));
}
