import type { KeyValueStorage } from '../data/store';

// Which columns of a table the owner hid, remembered in this browser (owner decision, 2026-12-03).

function keyOf(tableId: string): string {
  return `fmassman.hiddenColumns.${tableId}`;
}

/** The hidden column ids still in the table; anything unreadable counts as none hidden. */
export function readHiddenColumns(storage: KeyValueStorage, tableId: string, columnIds: readonly string[]): string[] {
  try {
    const raw: unknown = JSON.parse(storage.getItem(keyOf(tableId)) ?? '[]');
    if (!Array.isArray(raw)) return [];
    return raw.filter((id): id is string => typeof id === 'string' && columnIds.includes(id));
  } catch {
    return [];
  }
}

/** Remembers the hidden columns; if the browser refuses to store them, the choice lasts only this visit. */
export function writeHiddenColumns(storage: KeyValueStorage, tableId: string, hidden: readonly string[]): void {
  try {
    storage.setItem(keyOf(tableId), JSON.stringify(hidden));
  } catch {
    // Storage full or blocked: nothing to do.
  }
}
