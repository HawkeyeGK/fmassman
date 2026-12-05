import { offeredTagIds } from '../../components/filterMemory';
import { initialFilter } from '../../components/playerFilter';
import type { KeyValueStorage } from '../../data/store';
import type { TagWithId } from '../../data/types';

// The tags chosen in the side list are remembered per board in the browser only, as the view is
// (owner decision, 2026-12-05).

const PREFIX = 'fmassman.boardTags.';

/** The board's remembered tags without those no longer offered; the default tags when nothing usable is remembered. */
export function readSideTags(storage: KeyValueStorage, boardId: string, tags: readonly TagWithId[]): ReadonlySet<string> {
  try {
    const raw: unknown = JSON.parse(storage.getItem(PREFIX + boardId) ?? 'null');
    if (Array.isArray(raw)) return offeredTagIds(new Set<unknown>(raw), tags);
  } catch {
    // Unreadable: counts as nothing remembered.
  }
  return initialFilter(tags).tagIds;
}

export function writeSideTags(storage: KeyValueStorage, boardId: string, tagIds: ReadonlySet<string>): void {
  try {
    storage.setItem(PREFIX + boardId, JSON.stringify([...tagIds]));
  } catch {
    // Storage full or blocked: the choice lasts only until another board is chosen from.
  }
}

export function forgetSideTags(storage: KeyValueStorage, boardId: string): void {
  try {
    storage.removeItem(PREFIX + boardId);
  } catch {
    // Nothing to do; a stale entry is harmless.
  }
}
