import { loadPlayers, writePlayer } from './players';
import * as saves from './saves';
import type { Player, PlayerInput, SaveWithId } from './types';

// The in-memory store for the current save (docs/FM27-DESIGN.md sections 2 and 7). It loads the
// save list once, and the current save's players once per session. Players are read again only
// after an import (reloadPlayers) or a save switch. Edits update the store and write one document.

export const CURRENT_SAVE_KEY = 'fmassman.currentSaveId';

/** The part of localStorage the store uses, so tests can pass an in-memory one. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface AppState {
  /** Every save, oldest first; null until loaded. */
  saves: SaveWithId[] | null;
  currentSaveId: string | null;
  /** The current save's players by uniqueId; null until loaded or when no save is current. */
  players: ReadonlyMap<string, Player> | null;
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string | null;
}

export interface AppStore {
  getState(): AppState;
  subscribe(listener: () => void): () => void;
  /** Loads the saves and the remembered save's players. Runs once; later calls return the same promise. */
  start(): Promise<void>;
  selectSave(saveId: string): Promise<void>;
  createSave(name: string): Promise<SaveWithId>;
  renameSave(saveId: string, name: string): Promise<void>;
  reloadPlayers(): Promise<void>;
  putPlayer(player: PlayerInput): Promise<void>;
}

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export function createAppStore(storage: KeyValueStorage): AppStore {
  let state: AppState = { saves: null, currentSaveId: null, players: null, status: 'idle', error: null };
  const listeners = new Set<() => void>();
  let started: Promise<void> | undefined;
  // Each player load gets a number; a load that finishes after a newer one started is dropped.
  let loadNumber = 0;

  function set(patch: Partial<AppState>): void {
    state = { ...state, ...patch };
    for (const l of listeners) l();
  }

  async function loadCurrentPlayers(saveId: string): Promise<void> {
    const mine = ++loadNumber;
    set({ players: null, status: 'loading', error: null });
    try {
      const list = await loadPlayers(saveId);
      if (mine !== loadNumber) return;
      set({ players: new Map(list.map((p) => [p.uniqueId, p])), status: 'ready' });
    } catch (e) {
      if (mine !== loadNumber) return;
      set({ status: 'error', error: messageOf(e) });
    }
  }

  async function start(): Promise<void> {
    set({ status: 'loading', error: null });
    try {
      const list = await saves.listSaves();
      const remembered = storage.getItem(CURRENT_SAVE_KEY);
      const current = list.some((s) => s.id === remembered) ? remembered : null;
      // A remembered save that no longer exists is forgotten, so the app opens the Saves page.
      if (remembered !== null && current === null) storage.removeItem(CURRENT_SAVE_KEY);
      set({ saves: list, currentSaveId: current });
      if (current === null) set({ status: 'ready' });
      else await loadCurrentPlayers(current);
    } catch (e) {
      set({ status: 'error', error: messageOf(e) });
    }
  }

  return {
    getState: () => state,

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    start() {
      started ??= start();
      return started;
    },

    async selectSave(saveId) {
      if (!state.saves?.some((s) => s.id === saveId)) throw new Error('That save does not exist.');
      if (saveId === state.currentSaveId && state.players !== null) return;
      storage.setItem(CURRENT_SAVE_KEY, saveId);
      set({ currentSaveId: saveId });
      await loadCurrentPlayers(saveId);
    },

    async createSave(name) {
      const created = await saves.createSave(name);
      set({ saves: [...(state.saves ?? []), created] });
      return created;
    },

    async renameSave(saveId, name) {
      const stored = await saves.renameSave(saveId, name);
      set({ saves: (state.saves ?? []).map((s) => (s.id === saveId ? { ...s, name: stored } : s)) });
    },

    async reloadPlayers() {
      if (state.currentSaveId !== null) await loadCurrentPlayers(state.currentSaveId);
    },

    async putPlayer(player) {
      const saveId = state.currentSaveId;
      if (saveId === null) throw new Error('No save is selected.');
      const stored = await writePlayer(saveId, player);
      // Skip the store update if the owner switched saves while the write was in flight.
      if (saveId !== state.currentSaveId || state.players === null) return;
      const next = new Map(state.players);
      next.set(stored.uniqueId, stored);
      set({ players: next });
    },
  };
}
