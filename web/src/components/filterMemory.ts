import type { SortingState } from '@tanstack/react-table';
import type { KeyValueStorage } from '../data/store';
import { PLAYER_STATUSES, type TagWithId } from '../data/types';
import { offeredTags, type PlayerFilter } from './playerFilter';

// What the pages that remember their filters and sort share: reading and writing the browser's
// storage, and ignoring what is stored but no longer usable.

export const DEFAULT_SORTING: SortingState = [{ id: 'name', desc: false }];

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The object stored under the key; anything unreadable counts as nothing. */
export function readStored(storage: KeyValueStorage, key: string): Record<string, unknown> {
  try {
    const raw: unknown = JSON.parse(storage.getItem(key) ?? '{}');
    return isObject(raw) ? raw : {};
  } catch {
    return {};
  }
}

/** Stores one part and keeps the others; if the browser refuses, the choice lasts only this visit. */
export function writeStored(storage: KeyValueStorage, key: string, part: Record<string, unknown>): void {
  try {
    storage.setItem(key, JSON.stringify({ ...readStored(storage, key), ...part }));
  } catch {
    // Storage full or blocked: nothing to do.
  }
}

/** The chosen tags that are still offered: not archived or deleted. */
export function offeredTagIds(tagIds: ReadonlySet<unknown>, tags: readonly TagWithId[]): Set<string> {
  return new Set(offeredTags(tags).map((t) => t.id).filter((id) => tagIds.has(id)));
}

/** The filter without tags that are no longer offered. */
export function withOfferedTags(filter: PlayerFilter, tags: readonly TagWithId[]): PlayerFilter {
  return { ...filter, tagIds: offeredTagIds(filter.tagIds, tags) };
}

/** The remembered filter without tags no longer offered, or null when there is none to use. */
export function storedFilter(value: unknown, tags: readonly TagWithId[]): PlayerFilter | null {
  if (!isObject(value) || !Array.isArray(value.statuses) || !Array.isArray(value.tagIds)) return null;
  const statuses: unknown[] = value.statuses;
  return {
    statuses: new Set(PLAYER_STATUSES.filter((s) => statuses.includes(s))),
    tagIds: offeredTagIds(new Set<unknown>(value.tagIds), tags),
  };
}

/** The filter as it is stored. */
export function filterToStore(filter: PlayerFilter): { statuses: string[]; tagIds: string[] } {
  return { statuses: [...filter.statuses], tagIds: [...filter.tagIds] };
}

/** The remembered sort on columns the table still has, or null when there is none to use. */
export function storedSorting(value: unknown, columnIds: readonly string[]): SortingState | null {
  if (!Array.isArray(value)) return null;
  const sorting = (value as unknown[]).flatMap((s) =>
    isObject(s) && typeof s.id === 'string' && columnIds.includes(s.id) && typeof s.desc === 'boolean'
      ? [{ id: s.id, desc: s.desc }]
      : [],
  );
  return sorting.length > 0 ? sorting : null;
}
