import { categoryRank } from '../../calc/categories';
import { initialFilter, type PlayerFilter } from '../../components/playerFilter';
import { compareNames, sortName } from '../../components/playerNames';
import type { Player, TagWithId } from '../../data/types';

// What Player Tags shows: one row per player, one checkbox column per tag, plus the position
// group override (docs/FM27-DESIGN.md section 1; owner decisions, 2026-12-03).

export interface AssignmentRow {
  player: Player;
  sortName: string;
  /** True while a change to this player is being saved, so the row's controls are greyed out. */
  busy: boolean;
}

/**
 * The tag columns in display order: every unarchived tag, plus any archived tag some player still
 * has, so it can be removed (BUSINESS-RULES section 5; owner decision, 2026-12-03).
 */
export function tagColumns(tags: readonly TagWithId[], players: Iterable<Pick<Player, 'tagIds'>>): TagWithId[] {
  const held = new Set<string>();
  for (const p of players) for (const t of p.tagIds) held.add(t);
  return tags.filter((t) => !t.isArchived || held.has(t.id));
}

/** An archived tag can only be taken off a player who has it, never added (BUSINESS-RULES section 5). */
export function canTick(tag: TagWithId, player: Pick<Player, 'tagIds'>): boolean {
  return !tag.isArchived || player.tagIds.includes(tag.id);
}

/**
 * The rows sorted by last name. The table's sort is stable, so sorting a tag column keeps this
 * order among players with the same tick.
 */
export function assignmentRows(players: Iterable<Player>, saving: ReadonlyMap<string, number> = new Map()): AssignmentRow[] {
  return [...players]
    .map((player) => ({ player, sortName: sortName(player.name), busy: (saving.get(player.uniqueId) ?? 0) > 0 }))
    .sort((a, b) => compareNames(a.sortName, b.sortName));
}

/** Sorts the position group column in the groups' own order, players with no group last. */
export function groupSortKey(player: Pick<Player, 'positionGroup'>): number {
  return player.positionGroup === null ? 100 : categoryRank(player.positionGroup);
}

/**
 * The filter this page starts on: Roster and Scouted, and no tag, so every player shows while
 * tagging and a tick never hides the row (owner decision, 2026-12-03).
 */
export function startFilter(): PlayerFilter {
  return initialFilter([]);
}

export interface SaveError {
  id: number;
  text: string;
}

let nextErrorId = 0;

/** Adds a failed save to the list; earlier ones stay until dismissed (owner decision, 2026-12-03). */
export function addError(errors: readonly SaveError[], text: string): SaveError[] {
  return [...errors, { id: ++nextErrorId, text }];
}

/** The count of running saves per player after one starts (+1) or ends (-1). */
export function countChange(counts: ReadonlyMap<string, number>, uniqueId: string, delta: 1 | -1): Map<string, number> {
  const next = new Map(counts);
  const n = (next.get(uniqueId) ?? 0) + delta;
  if (n > 0) next.set(uniqueId, n);
  else next.delete(uniqueId);
  return next;
}
