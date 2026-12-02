import { loadPlayers, writePlayer } from './players';
import { readablePreferred, resetToBaseline } from './roleConfig';
import { InvalidStoredRolesError, loadRoles, loadStoredRolesUnchecked, saveRoles } from './roles';
import * as saves from './saves';
import type { Player, PlayerInput, SaveWithId, StoredRole } from './types';

// The in-memory store for the current save (docs/FM27-DESIGN.md sections 2 and 7). It loads the
// save list once, and the current save's players once per session. Players are read again only
// after an import (reloadPlayers) or a save switch. Edits update the store and write one document.
// The roles, shared by every save, load once per session alongside the saves.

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
  /** Every role; null until loaded. Loaded apart from the saves, so the Roles page needs no save. */
  roles: readonly StoredRole[] | null;
  rolesStatus: 'idle' | 'loading' | 'ready' | 'error';
  rolesError: string | null;
  /** True when the stored roles failed the check, so Reset is offered to repair them. */
  rolesInvalid: boolean;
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
  /**
   * Applies a change to the roles and writes them. Changes run one at a time, each on the roles
   * the earlier ones left, so quick edits are never lost. A failed write leaves the roles as they were.
   */
  changeRoles(change: (roles: readonly StoredRole[]) => StoredRole[]): Promise<void>;
  /**
   * Replaces the roles with the baseline, keeping preferred ticks (BUSINESS-RULES section 4). When
   * the stored roles failed the check, it reads them again and keeps the ticks it can still read.
   */
  resetRoles(): Promise<void>;
}

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export function createAppStore(storage: KeyValueStorage): AppStore {
  let state: AppState = {
    saves: null, currentSaveId: null, players: null, status: 'idle', error: null,
    roles: null, rolesStatus: 'idle', rolesError: null, rolesInvalid: false,
  };
  const listeners = new Set<() => void>();
  let started: Promise<void> | undefined;
  // Each player load gets a number; a load that finishes after a newer one started is dropped.
  let loadNumber = 0;
  // The tail of the queue of roles writes.
  let rolesWrites: Promise<void> = Promise.resolve();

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

  async function loadAllRoles(): Promise<void> {
    set({ rolesStatus: 'loading', rolesError: null, rolesInvalid: false });
    try {
      set({ roles: await loadRoles(), rolesStatus: 'ready' });
    } catch (e) {
      set({ rolesStatus: 'error', rolesError: messageOf(e), rolesInvalid: e instanceof InvalidStoredRolesError });
    }
  }

  /** Runs roles writes one at a time; the next waits for this one, whether it succeeds or fails. */
  function queueRolesWrite(work: () => Promise<void>): Promise<void> {
    const run = rolesWrites.then(work);
    rolesWrites = run.catch(() => undefined);
    return run;
  }

  function changeRoles(change: (roles: readonly StoredRole[]) => StoredRole[]): Promise<void> {
    return queueRolesWrite(async () => {
      const current = state.roles;
      if (current === null) throw new Error('The roles have not loaded yet.');
      const next = change(current);
      await saveRoles(next);
      set({ roles: next });
    });
  }

  /** Replaces stored roles that failed the check with the baseline, keeping the ticks still readable. */
  function repairRoles(): Promise<void> {
    return queueRolesWrite(async () => {
      const next = resetToBaseline(readablePreferred(await loadStoredRolesUnchecked()));
      await saveRoles(next);
      set({ roles: next, rolesStatus: 'ready', rolesError: null, rolesInvalid: false });
    });
  }

  async function loadSaves(): Promise<void> {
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
      started ??= Promise.all([loadSaves(), loadAllRoles()]).then(() => undefined);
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

    changeRoles,

    resetRoles() {
      return state.rolesInvalid ? repairRoles() : changeRoles(resetToBaseline);
    },
  };
}
