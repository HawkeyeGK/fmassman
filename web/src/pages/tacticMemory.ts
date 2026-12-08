import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useAppState } from '../data/StoreProvider';
import { preferredRoleIds } from '../data/tacticConfig';
import type { Tactic } from '../data/types';

// The tactic each page shows best roles for, remembered per page in this browser (owner decision,
// 2026-12-06). An empty choice is No tactic, the starting choice. A remembered tactic that has been
// deleted counts as No tactic.

const PREFIX = 'fmassman.tactic.';

/** The pages that have a tactic choice. */
export type TacticPage = 'roster' | 'player' | 'matrix' | 'pairs';

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The remembered tactic id for a page; '' for none. */
export function readTacticChoice(page: TacticPage): string {
  try {
    return window.localStorage.getItem(PREFIX + page) ?? '';
  } catch {
    return '';
  }
}

export function writeTacticChoice(page: TacticPage, tacticId: string): void {
  try {
    if (tacticId === '') window.localStorage.removeItem(PREFIX + page);
    else window.localStorage.setItem(PREFIX + page, tacticId);
  } catch {
    // The choice then lasts only until the page is reloaded.
  }
  for (const l of listeners) l();
}

/** The remembered id if that tactic still exists, otherwise '' (No tactic). */
export function resolveTacticChoice(remembered: string, tactics: readonly Tactic[]): string {
  return tactics.some((t) => t.id === remembered) ? remembered : '';
}

export interface TacticChoice {
  tactics: readonly Tactic[];
  /** The chosen tactic's id, or '' for No tactic. */
  tacticId: string;
  setTacticId: (tacticId: string) => void;
  /** The ids of the chosen tactic's roles, both phases; empty for No tactic. */
  preferredIds: ReadonlySet<string>;
  /** Why the tactics could not be loaded, or null. Pages then behave as No tactic. */
  error: string | null;
}

/** A page's tactic choice. Pages that share a choice, such as the Roster and Player Details' stepper, share its key. */
export function useTacticChoice(page: TacticPage): TacticChoice {
  const { tactics, tacticsStatus, tacticsError } = useAppState();
  const remembered = useSyncExternalStore(subscribe, () => readTacticChoice(page));
  const list = tactics ?? [];
  // While tactics load, the remembered choice is kept rather than reset to No tactic.
  const tacticId = tactics === null ? '' : resolveTacticChoice(remembered, list);
  const preferredIds = useMemo(() => preferredRoleIds(list, tacticId === '' ? null : tacticId), [list, tacticId]);
  const setTacticId = useCallback((id: string) => writeTacticChoice(page, id), [page]);
  return { tactics: list, tacticId, setTacticId, preferredIds, error: tacticsStatus === 'error' ? tacticsError : null };
}
