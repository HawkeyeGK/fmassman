import type { KeyValueStorage } from '../../data/store';
import type { PairPhase } from './cardModel';

// Which phase of possession a board's cards show is remembered per board in the browser only, as the
// view is (owner decision, 2026-12-06). A board with nothing usable remembered shows both.

const PREFIX = 'fmassman.boardPhase.';

export const PAIR_PHASES: readonly PairPhase[] = ['both', 'in', 'out'];

/** The board's remembered phase, or 'both' when there is none or it cannot be read. */
export function readPhase(storage: KeyValueStorage, boardId: string): PairPhase {
  try {
    const raw = storage.getItem(PREFIX + boardId);
    return PAIR_PHASES.find((p) => p === raw) ?? 'both';
  } catch {
    return 'both';
  }
}

export function writePhase(storage: KeyValueStorage, boardId: string, phase: PairPhase): void {
  try {
    if (phase === 'both') storage.removeItem(PREFIX + boardId);
    else storage.setItem(PREFIX + boardId, phase);
  } catch {
    // Storage full or blocked: the choice lasts only until the page is reloaded.
  }
}

export function forgetPhase(storage: KeyValueStorage, boardId: string): void {
  try {
    storage.removeItem(PREFIX + boardId);
  } catch {
    // Nothing to do; a stale entry is harmless.
  }
}
