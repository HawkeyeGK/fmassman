import type { SortingState } from '@tanstack/react-table';
import { initialFilter, offeredTags, type PlayerFilter } from '../../components/playerFilter';
import type { KeyValueStorage } from '../../data/store';
import { PLAYER_STATUSES, type TagWithId } from '../../data/types';

// The Roster's filters and sort, remembered per save in this browser, and its name search,
// remembered until the page is reloaded (owner decision, 2026-12-05).

const PREFIX = 'fmassman.rosterView.';

export const DEFAULT_SORTING: SortingState = [{ id: 'name', desc: false }];

export interface RosterSettings {
  filter: PlayerFilter;
  sorting: SortingState;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** What is stored for the save; anything unreadable counts as nothing. */
function readStored(storage: KeyValueStorage, saveId: string): Record<string, unknown> {
  try {
    const raw: unknown = JSON.parse(storage.getItem(PREFIX + saveId) ?? '{}');
    return isObject(raw) ? raw : {};
  } catch {
    return {};
  }
}

/** The filter without tags that are no longer offered (archived or deleted). */
export function withOfferedTags(filter: PlayerFilter, tags: readonly TagWithId[]): PlayerFilter {
  return { ...filter, tagIds: new Set(offeredTags(tags).map((t) => t.id).filter((id) => filter.tagIds.has(id))) };
}

/** The remembered filter without tags no longer offered, or null when there is none to use. */
function storedFilter(value: unknown, tags: readonly TagWithId[]): PlayerFilter | null {
  if (!isObject(value) || !Array.isArray(value.statuses) || !Array.isArray(value.tagIds)) return null;
  const statuses: unknown[] = value.statuses;
  const tagIds = new Set((value.tagIds as unknown[]).filter((id): id is string => typeof id === 'string'));
  return withOfferedTags({ statuses: new Set(PLAYER_STATUSES.filter((s) => statuses.includes(s))), tagIds }, tags);
}

/** The remembered sort on columns the table still has, or null when there is none to use. */
function storedSorting(value: unknown, columnIds: readonly string[]): SortingState | null {
  if (!Array.isArray(value)) return null;
  const sorting = (value as unknown[]).flatMap((s) =>
    isObject(s) && typeof s.id === 'string' && columnIds.includes(s.id) && typeof s.desc === 'boolean'
      ? [{ id: s.id, desc: s.desc }]
      : [],
  );
  return sorting.length > 0 ? sorting : null;
}

/** The save's remembered filter and sort; each starts as on a first visit until the owner changes it. */
export function readRosterSettings(
  storage: KeyValueStorage,
  saveId: string,
  tags: readonly TagWithId[],
  columnIds: readonly string[],
): RosterSettings {
  const stored = readStored(storage, saveId);
  return {
    filter: storedFilter(stored.filter, tags) ?? initialFilter(tags),
    sorting: storedSorting(stored.sorting, columnIds) ?? DEFAULT_SORTING,
  };
}

/** Stores one part and keeps the other; if the browser refuses, the choice lasts only this visit. */
function write(storage: KeyValueStorage, saveId: string, part: Record<string, unknown>): void {
  try {
    storage.setItem(PREFIX + saveId, JSON.stringify({ ...readStored(storage, saveId), ...part }));
  } catch {
    // Storage full or blocked: nothing to do.
  }
}

export function writeRosterFilter(storage: KeyValueStorage, saveId: string, filter: PlayerFilter): void {
  write(storage, saveId, { filter: { statuses: [...filter.statuses], tagIds: [...filter.tagIds] } });
}

export function writeRosterSorting(storage: KeyValueStorage, saveId: string, sorting: SortingState): void {
  write(storage, saveId, { sorting });
}

const searches = new Map<string, string>();

export function readRosterSearch(saveId: string): string {
  return searches.get(saveId) ?? '';
}

export function writeRosterSearch(saveId: string, search: string): void {
  searches.set(saveId, search);
}
