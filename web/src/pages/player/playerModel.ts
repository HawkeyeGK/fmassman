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
 * The tags offered in the tag popover, in display order: every unarchived tag, plus any
 * archived tag the player still has, so it can be removed (BUSINESS-RULES section 5; owner
 * decision, 2026-12-03).
 */
export function tagsShown(tags: readonly TagWithId[], player: Pick<Player, 'tagIds'>): TagWithId[] {
  return tags.filter((t) => !t.isArchived || player.tagIds.includes(t.id));
}

/** The tags the player has, in display order; an archived one is included, a tag id with no tag is not. */
export function appliedTags(tags: readonly TagWithId[], player: Pick<Player, 'tagIds'>): TagWithId[] {
  return tags.filter((t) => player.tagIds.includes(t.id));
}

/** The tags whose name contains the query, ignoring case and surrounding spaces; all of them for a blank query. */
export function filterTags(tags: readonly TagWithId[], query: string): TagWithId[] {
  const q = query.trim().toLowerCase();
  return q === '' ? [...tags] : tags.filter((t) => t.name.toLowerCase().includes(q));
}

/** The tag popover has a search box when the list is long (owner decision, 2026-12-06). */
export const TAG_SEARCH_AFTER = 8;

export function showTagSearch(tagCount: number): boolean {
  return tagCount > TAG_SEARCH_AFTER;
}

/** Height in feet and inches, as the game shows it: 76 is 6'4". */
export function heightText(inches: number | undefined): string {
  if (inches === undefined) return '';
  return `${Math.floor(inches / 12)}'${inches % 12}"`;
}

export interface RoleCell {
  id: string;
  name: string;
  category: string;
  score: Score;
  preferred: boolean;
}

export interface RoleColumn {
  category: string;
  cells: RoleCell[];
}

/**
 * The player's score for every role of the phase that applies to them. Goalkeepers get only the
 * Goalkeeper roles, and outfield players every other role (BUSINESS-RULES section 3).
 */
export function roleCells(player: Player, roles: readonly StoredRole[], phase: Phase): RoleCell[] {
  const preferred = new Set(roles.filter((r) => r.preferred).map((r) => r.id));
  return roleFits(player.attrs, player.isGoalkeeper, toCalcRoles(roles), phase).map((fit) => ({
    id: fit.roleId,
    name: fit.roleName,
    category: fit.category,
    score: fit.score,
    preferred: preferred.has(fit.roleId),
  }));
}

/**
 * The roles grouped by category, one column per category in category order, each column best
 * score first and by name among equal scores. Scores with ranges or unknowns order by the
 * calculated score, as everywhere else (UI-DESIGN, Uncertainty, heatmaps).
 */
export function roleColumns(cells: readonly RoleCell[]): RoleColumn[] {
  const byCategory = new Map<string, RoleCell[]>();
  for (const cell of cells) byCategory.set(cell.category, [...(byCategory.get(cell.category) ?? []), cell]);
  return [...byCategory]
    .sort(([a], [b]) => categoryRank(a) - categoryRank(b) || a.localeCompare(b))
    .map(([category, group]) => ({
      category,
      cells: group.sort((a, b) => b.score.value - a.score.value || a.name.localeCompare(b.name)),
    }));
}

/** The columns turned into rows, so row one holds the best role of every category; a missing cell is null. */
export function roleGridRows(columns: readonly RoleColumn[]): (RoleCell | null)[][] {
  const depth = Math.max(0, ...columns.map((c) => c.cells.length));
  return Array.from({ length: depth }, (_, i) => columns.map((c) => c.cells[i] ?? null));
}

/**
 * The colour scale for the role grid: every score in the phase of the Roster players of the viewed
 * player's kind (outfield or goalkeeper), so a shortlisted player is coloured against the squad
 * (owner decision, 2026-12-03). With no such Roster player, the viewed player's own scores set it.
 */
export function colourScale(players: Iterable<Player>, viewed: Player, roles: readonly StoredRole[], phase: Phase): HeatScale {
  const calc = toCalcRoles(roles);
  const scoresOf = (p: Player) => roleFits(p.attrs, p.isGoalkeeper, calc, phase).map((f) => f.score.value);
  const pool = [...players].filter((p) => p.status === 'roster' && p.isGoalkeeper === viewed.isGoalkeeper);
  return heatScale(pool.length > 0 ? pool.flatMap(scoresOf) : scoresOf(viewed));
}
