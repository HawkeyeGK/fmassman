import type { KeyValueStorage } from '../../data/store';
import { clampZoom, type View } from './boardGeometry';

// Pan and zoom are remembered per board in the browser only, so moving around never writes to
// Firestore (docs/FM27-DESIGN.md section 12).

const PREFIX = 'fmassman.boardView.';

/** The remembered view of a board, or null when there is none or it cannot be read. */
export function readView(storage: KeyValueStorage, boardId: string): View | null {
  try {
    const raw = storage.getItem(PREFIX + boardId);
    if (raw === null) return null;
    const v = JSON.parse(raw) as Record<string, unknown>;
    const ok = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
    if (!ok(v.x) || !ok(v.y) || !ok(v.zoom)) return null;
    return { x: v.x, y: v.y, zoom: clampZoom(v.zoom) };
  } catch {
    return null;
  }
}

export function writeView(storage: KeyValueStorage, boardId: string, view: View): void {
  try {
    storage.setItem(PREFIX + boardId, JSON.stringify({ x: view.x, y: view.y, zoom: view.zoom }));
  } catch {
    // Storage full or blocked: the view is simply not remembered.
  }
}

export function forgetView(storage: KeyValueStorage, boardId: string): void {
  try {
    storage.removeItem(PREFIX + boardId);
  } catch {
    // Nothing to do; a stale entry is harmless.
  }
}
