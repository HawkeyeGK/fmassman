import type { SortingState } from '@tanstack/react-table';
import { DEFAULT_SORTING, filterToStore, readStored, storedFilter, storedSorting, writeStored } from '../../components/filterMemory';
import { initialFilter, type PlayerFilter } from '../../components/playerFilter';
import type { KeyValueStorage } from '../../data/store';
import type { TagWithId } from '../../data/types';

// The Roster's filters and sort, remembered per save in this browser, and its name search,
// remembered until the page is reloaded (owner decision, 2026-12-05).

const PREFIX = 'fmassman.rosterView.';

export interface RosterSettings {
  filter: PlayerFilter;
  sorting: SortingState;
}

/** The save's remembered filter and sort; each starts as on a first visit until the owner changes it. */
export function readRosterSettings(
  storage: KeyValueStorage,
  saveId: string,
  tags: readonly TagWithId[],
  columnIds: readonly string[],
): RosterSettings {
  const stored = readStored(storage, PREFIX + saveId);
  return {
    filter: storedFilter(stored.filter, tags) ?? initialFilter(tags),
    sorting: storedSorting(stored.sorting, columnIds) ?? DEFAULT_SORTING,
  };
}

export function writeRosterFilter(storage: KeyValueStorage, saveId: string, filter: PlayerFilter): void {
  writeStored(storage, PREFIX + saveId, { filter: filterToStore(filter) });
}

export function writeRosterSorting(storage: KeyValueStorage, saveId: string, sorting: SortingState): void {
  writeStored(storage, PREFIX + saveId, { sorting });
}

const searches = new Map<string, string>();

export function readRosterSearch(saveId: string): string {
  return searches.get(saveId) ?? '';
}

export function writeRosterSearch(saveId: string, search: string): void {
  searches.set(saveId, search);
}
