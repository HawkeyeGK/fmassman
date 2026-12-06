import {
  applyItemsEdit,
  isEmptyEdit,
  leavesBoards,
  moveBoard,
  newBoard,
  renameBoard,
  sortBoards,
  withBoardTactic,
  type BoardItemsEdit,
  type BoardWithId,
} from './boardConfig';
import { convertBoardLayout, needsLayoutConversion } from './boardLayout';
import * as boards from './boards';
import type { ImportPlan } from './importPlan';
import { saveImport } from './imports';
import { addedTagProblems, type PlayerEdit } from './playerEdits';
import { deletePlayer, loadPlayers, updatePlayer, writePlayer } from './players';
import { resetToBaseline } from './roleConfig';
import { InvalidStoredRolesError, loadRoles, saveRoles } from './roles';
import * as saves from './saves';
import { moveTag, newTag, renameTag, setArchived, setDefault, sortTags } from './tagConfig';
import * as tags from './tags';
import { loadTactics, saveTactics } from './tactics';
import type { Player, PlayerInput, SaveWithId, StoredRole, Tactic, Tag, TagColor, TagWithId } from './types';

// The in-memory store for the current save (docs/FM27-DESIGN.md sections 2 and 7). It loads the
// save list once, and the current save's players once per session. Players are read again only
// after an import (reloadPlayers) or a save switch. Edits update the store and write one document.
// The save's tags load with its players. The roles, shared by every save, load once per session
// alongside the saves.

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
  /** The current save's tags in display order; null until loaded or when no save is current. */
  tags: readonly TagWithId[] | null;
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string | null;
  /** Every role; null until loaded. Loaded apart from the saves, so the Roles page needs no save. */
  roles: readonly StoredRole[] | null;
  rolesStatus: 'idle' | 'loading' | 'ready' | 'error';
  rolesError: string | null;
  /** True when the stored roles failed the check, so Reset is offered to repair them. */
  rolesInvalid: boolean;
  /** Every tactic, shared by every save; null until loaded. Empty when none was created. */
  tactics: readonly Tactic[] | null;
  tacticsStatus: 'idle' | 'loading' | 'ready' | 'error';
  tacticsError: string | null;
  /** The current save's boards in tab order; null until the Boards page first loads them. */
  boards: readonly BoardWithId[] | null;
  boardsStatus: 'idle' | 'loading' | 'ready' | 'error';
  boardsError: string | null;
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
   * Changes some fields of a player in the current save. Edits run one at a time, each worked out
   * from the player the earlier ones left, so quick clicks are never lost. A failed edit leaves
   * the player as it was. A change to Released or Scouted Cuts also takes the player's cards off
   * every board (BUSINESS-RULES section 7).
   */
  editPlayer(uniqueId: string, change: (player: Player) => PlayerEdit): Promise<void>;
  /** Deletes a player of the current save, their attribute history and their cards on boards. */
  deletePlayer(uniqueId: string): Promise<void>;
  /**
   * Saves an import planned for the given save, then reads the save and its players again.
   * Refused when that save is no longer the current one.
   */
  importPlayers(saveId: string, plan: ImportPlan, fileName: string): Promise<void>;
  /** Tag edits for the current save. They run one at a time, each on the tags the earlier ones left. */
  addTag(name: string): Promise<void>;
  renameTag(tagId: string, name: string): Promise<void>;
  setTagDefault(tagId: string, isDefault: boolean): Promise<void>;
  /** Archiving also turns Default off (BUSINESS-RULES section 5). */
  setTagArchived(tagId: string, isArchived: boolean): Promise<void>;
  moveTag(tagId: string, direction: 'up' | 'down'): Promise<void>;
  setTagColor(tagId: string, color: TagColor): Promise<void>;
  /** Refused with TagInUseError while any player has the tag. */
  deleteTag(tagId: string): Promise<void>;
  /**
   * Applies a change to the roles and writes them. Changes run one at a time, each on the roles
   * the earlier ones left, so quick edits are never lost. A failed write leaves the roles as they were.
   */
  changeRoles(change: (roles: readonly StoredRole[]) => StoredRole[]): Promise<void>;
  /**
   * Replaces the roles with the baseline (BUSINESS-RULES section 4). Tactics are not touched.
   * This also repairs stored roles that failed the check.
   */
  resetRoles(): Promise<void>;
  /**
   * Applies a change to the tactics and writes them, one at a time like changeRoles. A failed
   * write leaves the tactics as they were.
   */
  changeTactics(change: (tactics: readonly Tactic[]) => Tactic[]): Promise<void>;
  /** Loads the current save's boards, once per save; later calls return at once. */
  loadBoards(): Promise<void>;
  /**
   * Board edits for the current save. They run one at a time, each on the boards the earlier ones
   * left. A failed write leaves the boards as they were.
   */
  createBoard(name: string): Promise<string>;
  renameBoard(boardId: string, name: string): Promise<void>;
  moveBoard(boardId: string, direction: 'left' | 'right'): Promise<void>;
  /** snap, or tacticId (null for No tactic). */
  setBoardOptions(boardId: string, options: { snap?: boolean; tacticId?: string | null }): Promise<void>;
  deleteBoard(boardId: string): Promise<void>;
  /** Changes a board's cards and headings, worked out from the board the earlier edits left. */
  editBoard(boardId: string, change: (board: BoardWithId) => BoardItemsEdit): Promise<void>;
}

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export function createAppStore(storage: KeyValueStorage): AppStore {
  let state: AppState = {
    saves: null, currentSaveId: null, players: null, tags: null, status: 'idle', error: null,
    roles: null, rolesStatus: 'idle', rolesError: null, rolesInvalid: false,
    tactics: null, tacticsStatus: 'idle', tacticsError: null,
    boards: null, boardsStatus: 'idle', boardsError: null,
  };
  const listeners = new Set<() => void>();
  let started: Promise<void> | undefined;
  // Each player load gets a number; a load that finishes after a newer one started is dropped.
  let loadNumber = 0;
  // The tails of the queues of roles writes and tag writes.
  let rolesWrites: Promise<void> = Promise.resolve();
  let tacticsWrites: Promise<void> = Promise.resolve();
  let tagWrites: Promise<void> = Promise.resolve();
  let playerWrites: Promise<void> = Promise.resolve();
  let boardWrites: Promise<void> = Promise.resolve();
  // The save the loaded boards belong to, and the load in flight, so a page opened twice reads once.
  let boardsSaveId: string | null = null;
  let boardsLoad: { saveId: string; done: Promise<void> } | null = null;
  // The save the loaded tags belong to, and a count of tag writes that have finished, so a reload
  // keeps the tags on screen and never replaces them with a list read before a later write.
  let tagsSaveId: string | null = null;
  let tagWritesDone = 0;

  function set(patch: Partial<AppState>): void {
    state = { ...state, ...patch };
    for (const l of listeners) l();
  }

  async function loadCurrentPlayers(saveId: string): Promise<void> {
    const mine = ++loadNumber;
    if (boardsSaveId !== saveId) {
      boardsSaveId = null;
      boardsLoad = null;
      set({ boards: null, boardsStatus: 'idle', boardsError: null });
    }
    // Reloading the same save keeps its tags, so tag edits can carry on during the reload.
    set({ players: null, tags: tagsSaveId === saveId ? state.tags : null, status: 'loading', error: null });
    try {
      // Tags are read after any tag write already queued, so the list includes it.
      const readTags = tagWrites.then(async () => {
        const writesBefore = tagWritesDone;
        return { list: await tags.loadTags(saveId), writesBefore };
      });
      const [list, read] = await Promise.all([loadPlayers(saveId), readTags]);
      if (mine !== loadNumber) return;
      // A tag write that finished after the read is already in the store's tags, so those are kept.
      const keepTags = tagsSaveId === saveId && state.tags !== null && tagWritesDone !== read.writesBefore;
      tagsSaveId = saveId;
      set({ players: new Map(list.map((p) => [p.uniqueId, p])), tags: keepTags ? state.tags : read.list, status: 'ready' });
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

  /** Replaces stored roles that failed the check with the baseline. */
  function repairRoles(): Promise<void> {
    return queueRolesWrite(async () => {
      const next = resetToBaseline();
      await saveRoles(next);
      set({ roles: next, rolesStatus: 'ready', rolesError: null, rolesInvalid: false });
    });
  }

  async function loadAllTactics(): Promise<void> {
    set({ tacticsStatus: 'loading', tacticsError: null });
    try {
      set({ tactics: await loadTactics(), tacticsStatus: 'ready' });
    } catch (e) {
      set({ tacticsStatus: 'error', tacticsError: messageOf(e) });
    }
  }

  function changeTactics(change: (tactics: readonly Tactic[]) => Tactic[]): Promise<void> {
    const run = tacticsWrites.then(async () => {
      const current = state.tactics;
      if (current === null) throw new Error('The tactics have not loaded yet.');
      const next = change(current);
      await saveTactics(next);
      set({ tactics: next });
    });
    tacticsWrites = run.catch(() => undefined);
    return run;
  }

  /**
   * Runs a tag write after the earlier ones, on the current save's latest tags. The work returns
   * the tags as they now are; the store takes them unless the owner switched saves meanwhile.
   * The save is the one current when the change was asked for, so a queued change never lands in
   * a save switched to later.
   */
  function changeTags(work: (saveId: string, current: readonly TagWithId[]) => Promise<TagWithId[]>): Promise<void> {
    const saveId = state.currentSaveId;
    const run = tagWrites.then(async () => {
      if (saveId === null) throw new Error('No save is selected.');
      if (saveId !== state.currentSaveId) throw new Error('The save was switched, so the tag change was not saved.');
      const current = state.tags;
      if (current === null) throw new Error('The tags have not loaded yet.');
      const next = await work(saveId, current);
      tagWritesDone++;
      if (saveId === state.currentSaveId && tagsSaveId === saveId && state.tags !== null) set({ tags: sortTags(next) });
    });
    tagWrites = run.catch(() => undefined);
    return run;
  }

  /** Writes the named fields of one changed tag and returns the list with it replaced. */
  async function replaceTag(
    saveId: string,
    current: readonly TagWithId[],
    tag: TagWithId,
    fields: readonly (keyof Tag)[],
  ): Promise<TagWithId[]> {
    await tags.updateTag(saveId, tag, fields);
    return current.map((t) => (t.id === tag.id ? tag : t));
  }

  function findTag(current: readonly TagWithId[], tagId: string): TagWithId {
    const tag = current.find((t) => t.id === tagId);
    if (!tag) throw new Error('That tag does not exist.');
    return tag;
  }

  /**
   * Runs a player write after the earlier ones, on the current save's latest copy of the player.
   * The save is the one current when the change was asked for, so a queued change never lands in
   * a save switched to later. The work returns the player as stored, or null once deleted.
   */
  function changePlayer(uniqueId: string, work: (saveId: string, player: Player) => Promise<Player | null>): Promise<void> {
    const saveId = state.currentSaveId;
    const run = playerWrites.then(async () => {
      if (saveId === null) throw new Error('No save is selected.');
      if (saveId !== state.currentSaveId) throw new Error('The save was switched, so the change was not saved.');
      const player = state.players?.get(uniqueId);
      if (!player) throw new Error('That player is not in the current save.');
      const stored = await work(saveId, player);
      // Skip the store update if the owner switched saves while the write was in flight.
      if (saveId !== state.currentSaveId || state.players === null) return;
      const next = new Map(state.players);
      if (stored === null) next.delete(uniqueId);
      else next.set(uniqueId, stored);
      set({ players: next });
    });
    playerWrites = run.catch(() => undefined);
    return run;
  }

  function loadCurrentBoards(): Promise<void> {
    const saveId = state.currentSaveId;
    if (saveId === null) return Promise.reject(new Error('No save is selected.'));
    if (boardsSaveId === saveId && state.boards !== null) return Promise.resolve();
    if (boardsLoad?.saveId === saveId) return boardsLoad.done;
    set({ boards: null, boardsStatus: 'loading', boardsError: null });
    // Read after any board write already queued, so the list includes it.
    const done = boardWrites.then(async () => {
      try {
        const list = await boards.loadBoards(saveId);
        if (saveId !== state.currentSaveId) return;
        boardsSaveId = saveId;
        set({ boards: list, boardsStatus: 'ready' });
      } catch (e) {
        if (saveId !== state.currentSaveId) return;
        set({ boardsStatus: 'error', boardsError: messageOf(e) });
      } finally {
        if (boardsLoad?.done === done) boardsLoad = null;
      }
    });
    boardsLoad = { saveId, done };
    return done;
  }

  /**
   * Runs a board write after the earlier ones, on the current save's latest boards. The work
   * returns the boards as they now are; the store takes them unless the owner switched saves
   * meanwhile. The save is the one current when the change was asked for.
   */
  function changeBoards<T>(work: (saveId: string, current: readonly BoardWithId[]) => Promise<{ next: BoardWithId[]; result: T }>): Promise<T> {
    const saveId = state.currentSaveId;
    const run = boardWrites.then(async () => {
      if (saveId === null) throw new Error('No save is selected.');
      if (saveId !== state.currentSaveId) throw new Error('The save was switched, so the board change was not saved.');
      const current = state.boards;
      if (current === null || boardsSaveId !== saveId) throw new Error('The boards have not loaded yet.');
      const { next, result } = await work(saveId, current);
      if (saveId === state.currentSaveId && boardsSaveId === saveId) set({ boards: sortBoards(next) });
      return result;
    });
    boardWrites = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  /**
   * Takes a player's card off the loaded boards after the player's write has removed it from
   * Firestore. It runs in the board queue, so a board write already in flight cannot put the card
   * back in the store. A boards load still running may have read the card before it was removed,
   * so it is waited for first. Nothing to do when the save's boards are not loaded.
   */
  async function dropCards(saveId: string, uniqueId: string): Promise<void> {
    if (boardsLoad?.saveId === saveId) await boardsLoad.done;
    if (boardsSaveId !== saveId || state.boards === null) return;
    await changeBoards(async (_saveId, current) => ({
      next: current.map((b) => (Object.hasOwn(b.cards, uniqueId) ? applyItemsEdit(b, { remove: [uniqueId] }) : b)),
      result: undefined,
    })).catch(() => undefined);
  }

  function findBoard(current: readonly BoardWithId[], boardId: string): BoardWithId {
    const board = current.find((b) => b.id === boardId);
    if (!board) throw new Error('That board does not exist.');
    return board;
  }

  /**
   * Stores a board still laid out for the earlier card sizes, converted to the fixed card, the
   * first time the owner changes it (docs/FM27-DESIGN.md section 12). Returns the board as stored.
   */
  async function storeConverted(saveId: string, board: BoardWithId): Promise<BoardWithId> {
    if (!needsLayoutConversion(board)) return board;
    const next = convertBoardLayout(board);
    await boards.saveConvertedLayout(saveId, next);
    return next;
  }

  function replaced(current: readonly BoardWithId[], board: BoardWithId): BoardWithId[] {
    return current.map((b) => (b.id === board.id ? board : b));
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
      started ??= Promise.all([loadSaves(), loadAllRoles(), loadAllTactics()]).then(() => undefined);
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

    editPlayer(uniqueId, change) {
      return changePlayer(uniqueId, async (saveId, player) => {
        const edit = change(player);
        if (edit.tagIds !== undefined) {
          if (state.tags === null) throw new Error(`Player ${uniqueId} was not changed: the tags have not loaded yet.`);
          const problems = addedTagProblems(player.tagIds, edit.tagIds, state.tags);
          if (problems.length > 0) throw new Error(`Player ${uniqueId} was not changed: ${problems.join('; ')}.`);
        }
        const stored = await updatePlayer(saveId, uniqueId, edit);
        if (leavesBoards(edit.status)) await dropCards(saveId, uniqueId);
        return stored;
      });
    },

    deletePlayer(uniqueId) {
      return changePlayer(uniqueId, async (saveId) => {
        await deletePlayer(saveId, uniqueId);
        await dropCards(saveId, uniqueId);
        return null;
      });
    },

    async importPlayers(saveId, plan, fileName) {
      if (saveId !== state.currentSaveId) throw new Error('The save was switched, so the import was not saved.');
      const lastGameDate = state.saves?.find((s) => s.id === saveId)?.lastGameDate;
      try {
        await saveImport(saveId, plan, fileName, lastGameDate);
      } finally {
        // Read again even after a failure, since some batches may already be written and the
        // next preview must be planned against what is stored. Neither read hides the import's
        // own error: loadCurrentPlayers reports its failures in the state, and a failed save read
        // keeps the listed save as it was.
        if (saveId === state.currentSaveId) await loadCurrentPlayers(saveId);
        try {
          const stored = await saves.loadSave(saveId);
          set({ saves: (state.saves ?? []).map((s) => (s.id === saveId ? stored : s)) });
        } catch {
          // The list keeps its earlier copy of the save; the next app start reads it again.
        }
      }
    },

    addTag(name) {
      return changeTags(async (saveId, current) => [...current, await tags.createTag(saveId, newTag(current, name))]);
    },

    renameTag(tagId, name) {
      return changeTags((saveId, current) => replaceTag(saveId, current, renameTag(current, tagId, name), ['name']));
    },

    setTagDefault(tagId, isDefault) {
      return changeTags((saveId, current) =>
        replaceTag(saveId, current, setDefault(findTag(current, tagId), isDefault), ['isDefault']),
      );
    },

    setTagArchived(tagId, isArchived) {
      // Archiving also writes Default, which it turns off.
      return changeTags((saveId, current) =>
        replaceTag(saveId, current, setArchived(findTag(current, tagId), isArchived), ['isArchived', 'isDefault']),
      );
    },

    setTagColor(tagId, color) {
      return changeTags((saveId, current) => replaceTag(saveId, current, { ...findTag(current, tagId), color }, ['color']));
    },

    moveTag(tagId, direction) {
      return changeTags(async (saveId, current) => {
        const changes = moveTag(current, tagId, direction);
        if (changes.length > 0) await tags.reorderTags(saveId, changes);
        const orders = new Map(changes.map((c) => [c.id, c.order]));
        return current.map((t) => ({ ...t, order: orders.get(t.id) ?? t.order }));
      });
    },

    deleteTag(tagId) {
      return changeTags(async (saveId, current) => {
        await tags.deleteTag(saveId, findTag(current, tagId).id);
        return current.filter((t) => t.id !== tagId);
      });
    },

    changeRoles,

    changeTactics,

    resetRoles() {
      return state.rolesInvalid ? repairRoles() : changeRoles(() => resetToBaseline());
    },

    loadBoards: loadCurrentBoards,

    createBoard(name) {
      return changeBoards(async (saveId, current) => {
        const created = await boards.createBoard(saveId, newBoard(current, name));
        return { next: [...current, created], result: created.id };
      });
    },

    renameBoard(boardId, name) {
      return changeBoards(async (saveId, current) => {
        const board = await storeConverted(saveId, renameBoard(current, boardId, name));
        await boards.updateBoard(saveId, board, ['name']);
        return { next: replaced(current, board), result: undefined };
      });
    },

    moveBoard(boardId, direction) {
      return changeBoards(async (saveId, current) => {
        const changes = moveBoard(current, boardId, direction);
        const orders = new Map(changes.map((c) => [c.id, c.order]));
        // Every board whose tab order is saved is converted too, so a save of a board always stores its layout.
        const prepared: BoardWithId[] = [];
        for (const b of current) prepared.push(orders.has(b.id) ? await storeConverted(saveId, b) : b);
        if (changes.length > 0) await boards.reorderBoards(saveId, changes);
        return { next: prepared.map((b) => ({ ...b, order: orders.get(b.id) ?? b.order })), result: undefined };
      });
    },

    setBoardOptions(boardId, options) {
      return changeBoards(async (saveId, current) => {
        const fields = (['snap', 'tacticId'] as const).filter((f) => options[f] !== undefined);
        // Converted before the new snap setting applies, so the positions are rounded as the owner saw them.
        const stored = fields.length > 0 ? await storeConverted(saveId, findBoard(current, boardId)) : findBoard(current, boardId);
        let board = stored;
        if (options.snap !== undefined) board = { ...board, snap: options.snap };
        if (options.tacticId !== undefined) board = withBoardTactic(board, options.tacticId);
        if (fields.length > 0) await boards.updateBoard(saveId, board, fields);
        return { next: replaced(current, board), result: undefined };
      });
    },

    deleteBoard(boardId) {
      return changeBoards(async (saveId, current) => {
        await boards.deleteBoard(saveId, findBoard(current, boardId).id);
        return { next: current.filter((b) => b.id !== boardId), result: undefined };
      });
    },

    editBoard(boardId, change) {
      return changeBoards(async (saveId, current) => {
        // The change is worked out on the board as the page shows it, in the fixed card's positions.
        const board = convertBoardLayout(findBoard(current, boardId));
        const edit = change(board);
        if (isEmptyEdit(edit)) return { next: [...current], result: undefined };
        await storeConverted(saveId, findBoard(current, boardId));
        await boards.editBoardItems(saveId, boardId, edit);
        return { next: replaced(current, applyItemsEdit(board, edit)), result: undefined };
      });
    },
  };
}
