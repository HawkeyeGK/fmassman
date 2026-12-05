import type { SortingState } from '@tanstack/react-table';
import { matchesFilter, type PlayerFilter } from '../../components/playerFilter';
import { orderedRows, type RowRules } from '../../components/tableModel';
import type { TagWithId } from '../../data/types';
import { rosterColumns } from './rosterColumns';
import type { RosterRow } from './rosterRows';

// Which players the Roster shows and in what order, shared by the Roster and Player Details'
// Previous and Next.

/** The rows that pass the status and tag filters; keepId's player stays in either way. */
export function filteredRows(rows: readonly RosterRow[], filter: PlayerFilter, keepId?: string): RosterRow[] {
  return rows.filter((r) => r.player.uniqueId === keepId || matchesFilter(r.player, filter));
}

/** How the Roster's table keys, searches and sorts its rows. */
export const ROSTER_KEY = (row: RosterRow) => row.player.uniqueId;
export const ROSTER_SEARCH = (row: RosterRow) => row.player.name;

/**
 * The players' ids in the order the Roster shows them. keepId's player is included, at their
 * sorted place, even when the filters or the search leave them out.
 */
export function rosterOrder(
  rows: readonly RosterRow[],
  tags: readonly TagWithId[],
  view: { filter: PlayerFilter; sorting: SortingState; search: string },
  keepId?: string,
): string[] {
  const rules: RowRules<RosterRow> = {
    rows: filteredRows(rows, view.filter, keepId),
    columns: rosterColumns(tags),
    rowKey: ROSTER_KEY,
    searchOf: ROSTER_SEARCH,
    keepKey: keepId,
  };
  return orderedRows(rules, view.sorting, view.search).map(ROSTER_KEY);
}

export interface Neighbours {
  /** The player's place in the order, counted from 1; 0 when not in it. */
  position: number;
  total: number;
  /** The ids either side, or null at an end. */
  previous: string | null;
  next: string | null;
}

export function neighbours(order: readonly string[], id: string): Neighbours {
  const i = order.indexOf(id);
  return {
    position: i + 1,
    total: order.length,
    previous: i > 0 ? order[i - 1]! : null,
    next: i >= 0 && i < order.length - 1 ? order[i + 1]! : null,
  };
}
