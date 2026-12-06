import { doc, setDoc } from 'firebase/firestore';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { firebase } from './firebase';
import { planImport } from './importPlan';
import { newImportId } from './imports';
import { addHeading, placeCard } from './boardConfig';
import { createBoard as storeBoard, loadBoards } from './boards';
import { setTag } from './playerEdits';
import { loadPlayers, writePlayer } from './players';
import { baselineRoles, setWeight } from './roleConfig';
import { createSave } from './saves';
import { addTactic, setTacticRole } from './tacticConfig';
import { CURRENT_SAVE_KEY, createAppStore } from './store';
import { createTag, loadTags } from './tags';
import { clearFirestore, memoryStorage, signInAs, signOutTestUser } from './testing/emulator';
import { testPlayer } from './testing/fixtures';

// Runs against the Auth and Firestore emulators, through the real firestore.rules.

beforeEach(async () => {
  await clearFirestore();
  await signInAs();
});

afterAll(async () => {
  await signOutTestUser();
});

describe('store', () => {
  it('start_LoadsSavesAndNoPlayers_WhenNothingRemembered', async () => {
    await createSave('Only save');
    const store = createAppStore(memoryStorage());
    await store.start();

    const state = store.getState();
    expect(state.saves?.map((s) => s.name)).toEqual(['Only save']);
    expect(state.currentSaveId).toBeNull();
    expect(state.players).toBeNull();
    expect(state.status).toBe('ready');
  });

  it('start_LoadsRememberedSavesPlayers', async () => {
    const save = await createSave('Remembered');
    await writePlayer(save.id, testPlayer('101'));
    const store = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: save.id }));
    await store.start();

    const state = store.getState();
    expect(state.currentSaveId).toBe(save.id);
    expect([...(state.players?.keys() ?? [])]).toEqual(['101']);
    expect(state.status).toBe('ready');
  });

  it('start_ForgetsRememberedSave_WhenItNoLongerExists', async () => {
    const storage = memoryStorage({ [CURRENT_SAVE_KEY]: 'gone' });
    const store = createAppStore(storage);
    await store.start();

    expect(store.getState().currentSaveId).toBeNull();
    expect(storage.items.has(CURRENT_SAVE_KEY)).toBe(false);
  });

  it('start_RunsOnce_WhenCalledTwice', async () => {
    const store = createAppStore(memoryStorage());
    expect(store.start()).toBe(store.start());
  });

  it('start_ReportsError_WhenAccessRefused', async () => {
    await signInAs('someone.else@example.com');
    const store = createAppStore(memoryStorage());
    await store.start();

    expect(store.getState().status).toBe('error');
    expect(store.getState().error).not.toBeNull();
  });

  it('selectSave_RemembersSaveAndLoadsItsPlayers', async () => {
    const a = await createSave('A');
    const b = await createSave('B');
    await writePlayer(a.id, testPlayer('1'));
    await writePlayer(b.id, testPlayer('2'));
    const storage = memoryStorage({ [CURRENT_SAVE_KEY]: a.id });
    const store = createAppStore(storage);
    await store.start();

    await store.selectSave(b.id);
    expect(store.getState().currentSaveId).toBe(b.id);
    expect([...(store.getState().players?.keys() ?? [])]).toEqual(['2']);
    expect(storage.items.get(CURRENT_SAVE_KEY)).toBe(b.id);
  });

  it('selectSave_KeepsLoadedPlayers_WhenSaveAlreadyCurrent', async () => {
    const save = await createSave('A');
    const store = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: save.id }));
    await store.start();
    const before = store.getState().players;

    await writePlayer(save.id, testPlayer('added-elsewhere'));
    await store.selectSave(save.id);
    expect(store.getState().players).toBe(before);
  });

  it('selectSave_Throws_WhenSaveUnknown', async () => {
    const store = createAppStore(memoryStorage());
    await store.start();
    await expect(store.selectSave('nope')).rejects.toThrow('That save does not exist.');
  });

  it('selectSave_KeepsOnlyLatestPlayers_WhenSwitchedQuickly', async () => {
    const a = await createSave('A');
    const b = await createSave('B');
    await writePlayer(a.id, testPlayer('1'));
    await writePlayer(b.id, testPlayer('2'));
    const store = createAppStore(memoryStorage());
    await store.start();

    await Promise.all([store.selectSave(a.id), store.selectSave(b.id)]);
    expect(store.getState().currentSaveId).toBe(b.id);
    expect([...(store.getState().players?.keys() ?? [])]).toEqual(['2']);
  });

  it('reloadPlayers_ReadsThePlayersAgain', async () => {
    const save = await createSave('A');
    const store = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: save.id }));
    await store.start();
    expect(store.getState().players?.size).toBe(0);

    await writePlayer(save.id, testPlayer('imported'));
    await store.reloadPlayers();
    expect([...(store.getState().players?.keys() ?? [])]).toEqual(['imported']);
  });

  it('createSave_AddsToListWithoutSwitching', async () => {
    const store = createAppStore(memoryStorage());
    await store.start();
    const created = await store.createSave(' New ');

    expect(store.getState().saves?.map((s) => s.name)).toEqual(['New']);
    expect(created.name).toBe('New');
    expect(store.getState().currentSaveId).toBeNull();
  });

  it('renameSave_UpdatesTheList', async () => {
    const save = await createSave('Old');
    const store = createAppStore(memoryStorage());
    await store.start();
    await store.renameSave(save.id, ' Renamed ');

    expect(store.getState().saves?.map((s) => s.name)).toEqual(['Renamed']);
  });

  it('putPlayer_WritesAndUpdatesTheStore', async () => {
    const save = await createSave('A');
    await writePlayer(save.id, testPlayer('1'));
    const store = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: save.id }));
    await store.start();

    await store.putPlayer(testPlayer('1', { status: 'released' }));
    expect(store.getState().players?.get('1')?.status).toBe('released');

    const fresh = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: save.id }));
    await fresh.start();
    expect(fresh.getState().players?.get('1')?.status).toBe('released');
  });

  it('putPlayer_Throws_WhenNoSaveSelected', async () => {
    const store = createAppStore(memoryStorage());
    await store.start();
    await expect(store.putPlayer(testPlayer('1'))).rejects.toThrow('No save is selected.');
  });

  it('editPlayer_WritesAndUpdatesTheStore', async () => {
    const save = await createSave('A');
    await writePlayer(save.id, testPlayer('1'));
    const store = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: save.id }));
    await store.start();

    await store.editPlayer('1', () => ({ status: 'scoutedCuts' }));
    expect(store.getState().players?.get('1')?.status).toBe('scoutedCuts');
    expect((await loadPlayers(save.id))[0]?.status).toBe('scoutedCuts');
  });

  it('editPlayer_KeepsEveryChange_WhenMadeQuickly', async () => {
    const save = await createSave('A');
    const a = await createTag(save.id, { name: 'A', isDefault: false, isArchived: false, order: 0 });
    const b = await createTag(save.id, { name: 'B', isDefault: false, isArchived: false, order: 1 });
    await writePlayer(save.id, testPlayer('1'));
    const store = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: save.id }));
    await store.start();

    // Each change is worked out from the player the earlier ones left.
    await Promise.all([
      store.editPlayer('1', (p) => setTag(p, a.id, true)),
      store.editPlayer('1', (p) => setTag(p, b.id, true)),
    ]);
    expect(store.getState().players?.get('1')?.tagIds).toEqual([a.id, b.id]);
    expect((await loadPlayers(save.id))[0]?.tagIds).toEqual([a.id, b.id]);
  });

  it('editPlayer_RefusesToAddAnArchivedOrUnknownTag', async () => {
    const save = await createSave('A');
    const old = await createTag(save.id, { name: 'Old', isDefault: false, isArchived: true, order: 0 });
    await writePlayer(save.id, testPlayer('1'));
    const store = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: save.id }));
    await store.start();

    await expect(store.editPlayer('1', (p) => setTag(p, old.id, true))).rejects.toThrow('tag Old is archived');
    await expect(store.editPlayer('1', (p) => setTag(p, 'nope', true))).rejects.toThrow('tag nope is not in this save');
    expect((await loadPlayers(save.id))[0]?.tagIds).toEqual([]);
  });

  it('editPlayer_RemovesAnArchivedTag', async () => {
    const save = await createSave('A');
    const old = await createTag(save.id, { name: 'Old', isDefault: false, isArchived: true, order: 0 });
    await writePlayer(save.id, testPlayer('1', { tagIds: [old.id] }));
    const store = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: save.id }));
    await store.start();

    await store.editPlayer('1', (p) => setTag(p, old.id, false));
    expect((await loadPlayers(save.id))[0]?.tagIds).toEqual([]);
  });

  it('editPlayer_RejectsAndKeepsThePlayer_WhenEditInvalid', async () => {
    const save = await createSave('A');
    await writePlayer(save.id, testPlayer('1'));
    const store = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: save.id }));
    await store.start();
    const before = store.getState().players?.get('1');

    await expect(store.editPlayer('1', () => ({ status: 'loaned' as never }))).rejects.toThrow('Player 1 was not changed');
    expect(store.getState().players?.get('1')).toBe(before);
    // A later valid edit still goes through.
    await store.editPlayer('1', () => ({ status: 'released' }));
    expect(store.getState().players?.get('1')?.status).toBe('released');
  });

  it('editPlayer_Throws_WhenPlayerNotInTheSave', async () => {
    const save = await createSave('A');
    const store = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: save.id }));
    await store.start();
    await expect(store.editPlayer('nobody', () => ({ status: 'released' }))).rejects.toThrow(
      'That player is not in the current save.',
    );
  });

  it('editPlayer_IsRefused_WhenSaveSwitchedBeforeItRuns', async () => {
    const a = await createSave('A');
    const b = await createSave('B');
    await writePlayer(a.id, testPlayer('1'));
    await writePlayer(b.id, testPlayer('1'));
    const store = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: a.id }));
    await store.start();

    const editing = store.editPlayer('1', () => ({ status: 'released' }));
    const switching = store.selectSave(b.id);
    await expect(editing).rejects.toThrow('The save was switched, so the change was not saved.');
    await switching;
    expect((await loadPlayers(a.id))[0]?.status).toBe('roster');
    expect((await loadPlayers(b.id))[0]?.status).toBe('roster');
  });

  it('deletePlayer_RemovesFromTheStoreAndFirestore', async () => {
    const save = await createSave('A');
    await writePlayer(save.id, testPlayer('1'));
    await writePlayer(save.id, testPlayer('2'));
    const store = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: save.id }));
    await store.start();

    await store.deletePlayer('1');
    expect([...(store.getState().players?.keys() ?? [])]).toEqual(['2']);
    expect((await loadPlayers(save.id)).map((p) => p.uniqueId)).toEqual(['2']);
  });

  it('deletePlayer_Throws_WhenPlayerNotInTheSave', async () => {
    const save = await createSave('A');
    const store = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: save.id }));
    await store.start();
    await expect(store.deletePlayer('nobody')).rejects.toThrow('That player is not in the current save.');
  });

  it('subscribe_NotifiesOnChangeUntilUnsubscribed', async () => {
    const store = createAppStore(memoryStorage());
    let calls = 0;
    const unsubscribe = store.subscribe(() => calls++);
    await store.start();
    const afterStart = calls;
    expect(afterStart).toBeGreaterThan(0);

    unsubscribe();
    await store.createSave('Quiet');
    expect(calls).toBe(afterStart);
  });
});

describe('store roles', () => {
  it('start_LoadsBaselineRoles_WhenNothingStored', async () => {
    const store = createAppStore(memoryStorage());
    await store.start();

    expect(store.getState().rolesStatus).toBe('ready');
    expect(store.getState().roles).toEqual(baselineRoles());
  });

  it('start_ReportsRolesError_WhenAccessRefused', async () => {
    await signInAs('someone.else@example.com');
    const store = createAppStore(memoryStorage());
    await store.start();

    expect(store.getState().rolesStatus).toBe('error');
    expect(store.getState().rolesError).not.toBeNull();
    expect(store.getState().roles).toBeNull();
  });

  it('changeRoles_WritesAndUpdatesTheStore', async () => {
    const store = createAppStore(memoryStorage());
    await store.start();
    const id = baselineRoles()[0]!.id;

    await store.changeRoles((roles) => setWeight(roles, id, 'Pace', 9));
    expect(store.getState().roles?.find((r) => r.id === id)?.weights.Pace).toBe(9);

    const fresh = createAppStore(memoryStorage());
    await fresh.start();
    expect(fresh.getState().roles?.find((r) => r.id === id)?.weights.Pace).toBe(9);
  });

  it('changeRoles_KeepsEveryChange_WhenMadeQuickly', async () => {
    const store = createAppStore(memoryStorage());
    await store.start();
    const [a, b] = baselineRoles();

    await Promise.all([
      store.changeRoles((roles) => setWeight(roles, a!.id, 'Pace', 8)),
      store.changeRoles((roles) => setWeight(roles, b!.id, 'Pace', 9)),
    ]);
    const fresh = createAppStore(memoryStorage());
    await fresh.start();
    const stored = fresh.getState().roles!;
    expect(stored.find((r) => r.id === a!.id)?.weights.Pace).toBe(8);
    expect(stored.find((r) => r.id === b!.id)?.weights.Pace).toBe(9);
  });

  it('changeRoles_RejectsAndKeepsRoles_WhenChangeInvalid', async () => {
    const store = createAppStore(memoryStorage());
    await store.start();
    const before = store.getState().roles;
    const id = baselineRoles()[0]!.id;

    await expect(store.changeRoles((roles) => setWeight(roles, id, 'Pace', 0))).rejects.toThrow('Roles were not saved');
    expect(store.getState().roles).toBe(before);
    // A later valid change still goes through.
    await store.changeRoles((roles) => setWeight(roles, id, 'Pace', 4));
    expect(store.getState().roles?.find((r) => r.id === id)?.weights.Pace).toBe(4);
  });

  it('changeRoles_Throws_WhenRolesNotLoaded', async () => {
    const store = createAppStore(memoryStorage());
    await expect(store.changeRoles((roles) => [...roles])).rejects.toThrow('The roles have not loaded yet.');
  });

  it('start_MarksRolesInvalid_WhenStoredRolesInvalid', async () => {
    await setDoc(doc(firebase().db, 'config', 'roles'), { roles: 'not a list' });
    const store = createAppStore(memoryStorage());
    await store.start();

    expect(store.getState().rolesStatus).toBe('error');
    expect(store.getState().rolesInvalid).toBe(true);
  });

  it('start_LeavesRolesInvalidFalse_WhenAccessRefused', async () => {
    await signInAs('someone.else@example.com');
    const store = createAppStore(memoryStorage());
    await store.start();

    expect(store.getState().rolesStatus).toBe('error');
    expect(store.getState().rolesInvalid).toBe(false);
  });

  it('resetRoles_RepairsInvalidStoredRoles', async () => {
    const id = baselineRoles()[0]!.id;
    await setDoc(doc(firebase().db, 'config', 'roles'), {
      roles: [{ id, weights: 'broken' }, { id: 'gone' }],
    });
    const store = createAppStore(memoryStorage());
    await store.start();

    await store.resetRoles();
    const state = store.getState();
    expect(state.rolesStatus).toBe('ready');
    expect(state.rolesInvalid).toBe(false);
    expect(state.rolesError).toBeNull();
    expect(state.roles).toEqual(baselineRoles());

    const fresh = createAppStore(memoryStorage());
    await fresh.start();
    expect(fresh.getState().roles).toEqual(state.roles);
  });

  it('resetRoles_Throws_WhenRolesFailedToLoadButAreValid', async () => {
    await signInAs('someone.else@example.com');
    const store = createAppStore(memoryStorage());
    await store.start();
    await expect(store.resetRoles()).rejects.toThrow('The roles have not loaded yet.');
  });

  it('resetRoles_RestoresBaseline', async () => {
    const store = createAppStore(memoryStorage());
    await store.start();
    const id = baselineRoles()[0]!.id;
    await store.changeRoles((roles) => setWeight(roles, id, 'Pace', 10));

    await store.resetRoles();
    const after = store.getState().roles!.find((r) => r.id === id)!;
    expect(after.weights).toEqual(baselineRoles()[0]!.weights);
  });
});

describe('store tactics', () => {
  it('start_LoadsNoTactics_WhenNothingStored', async () => {
    const store = createAppStore(memoryStorage());
    await store.start();
    expect(store.getState().tacticsStatus).toBe('ready');
    expect(store.getState().tactics).toEqual([]);
  });

  it('changeTactics_WritesAndUpdatesTheStore', async () => {
    const store = createAppStore(memoryStorage());
    await store.start();
    await store.changeTactics((all) => addTactic(all, 'Gegenpress', 'a'));
    expect(store.getState().tactics).toHaveLength(1);

    const fresh = createAppStore(memoryStorage());
    await fresh.start();
    expect(fresh.getState().tactics).toEqual([{ id: 'a', name: 'Gegenpress', inRoles: [], outRoles: [] }]);
  });

  it('changeTactics_KeepsEveryChange_WhenMadeQuickly', async () => {
    const store = createAppStore(memoryStorage());
    await store.start();
    await store.changeTactics((all) => addTactic(all, 'One', 'a'));
    await Promise.all([
      store.changeTactics((all) => setTacticRole(all, 'a', 'InPossession', 'r1', true)),
      store.changeTactics((all) => setTacticRole(all, 'a', 'OutPossession', 'r2', true)),
    ]);
    const fresh = createAppStore(memoryStorage());
    await fresh.start();
    expect(fresh.getState().tactics![0]).toMatchObject({ inRoles: ['r1'], outRoles: ['r2'] });
  });

  it('changeTactics_RejectsAndKeepsTactics_WhenChangeInvalid', async () => {
    const store = createAppStore(memoryStorage());
    await store.start();
    await store.changeTactics((all) => addTactic(all, 'One', 'a'));
    await expect(store.changeTactics((all) => addTactic(all, 'one', 'b'))).rejects.toThrow('already a tactic');
    expect(store.getState().tactics).toHaveLength(1);
  });

  it('resetRoles_LeavesTactics', async () => {
    const store = createAppStore(memoryStorage());
    await store.start();
    await store.changeTactics((all) => addTactic(all, 'One', 'a'));
    await store.resetRoles();
    expect(store.getState().tactics).toHaveLength(1);
  });

  it('start_ReportsTacticsError_WhenAccessRefused', async () => {
    await signInAs('someone.else@example.com');
    const store = createAppStore(memoryStorage());
    await store.start();
    expect(store.getState().tacticsStatus).toBe('error');
    expect(store.getState().tactics).toBeNull();
  });
});

describe('store tags', () => {
  function tagInput(name: string, order: number) {
    return { name, isDefault: false, isArchived: false, order };
  }

  async function startWithSave() {
    const save = await createSave('A');
    const store = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: save.id }));
    await store.start();
    return { save, store };
  }

  it('start_LoadsTheCurrentSavesTags', async () => {
    const save = await createSave('A');
    const tag = await createTag(save.id, tagInput('First Team', 0));
    const store = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: save.id }));
    await store.start();

    expect(store.getState().tags).toEqual([tag]);
  });

  it('start_LeavesTagsNull_WhenNoSaveSelected', async () => {
    const store = createAppStore(memoryStorage());
    await store.start();
    expect(store.getState().tags).toBeNull();
  });

  it('selectSave_LoadsThatSavesTags', async () => {
    const a = await createSave('A');
    const b = await createSave('B');
    await createTag(a.id, tagInput('In A', 0));
    const inB = await createTag(b.id, tagInput('In B', 0));
    const store = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: a.id }));
    await store.start();

    await store.selectSave(b.id);
    expect(store.getState().tags).toEqual([inB]);
  });

  it('addTag_WritesAndAddsAtTheEnd', async () => {
    const { save, store } = await startWithSave();
    await store.addTag('First Team');
    await store.addTag(' Loans ');

    expect(store.getState().tags?.map((t) => [t.name, t.order])).toEqual([
      ['First Team', 0],
      ['Loans', 1],
    ]);
    expect(await loadTags(save.id)).toEqual(store.getState().tags);
  });

  it('addTag_Throws_WhenNameTaken', async () => {
    const { save, store } = await startWithSave();
    await store.addTag('Loans');
    await expect(store.addTag('LOANS')).rejects.toThrow('There is already a tag called Loans.');
    expect(await loadTags(save.id)).toHaveLength(1);
  });

  it('addTag_Throws_WhenNoSaveSelected', async () => {
    const store = createAppStore(memoryStorage());
    await store.start();
    await expect(store.addTag('Loans')).rejects.toThrow('No save is selected.');
  });

  it('renameTag_WritesAndUpdatesTheStore', async () => {
    const { save, store } = await startWithSave();
    await store.addTag('Loans');
    const id = store.getState().tags![0]!.id;

    await store.renameTag(id, 'Loaned out');
    expect(store.getState().tags?.[0]?.name).toBe('Loaned out');
    expect((await loadTags(save.id))[0]?.name).toBe('Loaned out');
  });

  it('setTagColor_WritesAndUpdatesTheStore', async () => {
    const { save, store } = await startWithSave();
    await store.addTag('Loans');
    const id = store.getState().tags![0]!.id;

    await store.setTagColor(id, 'blue');
    expect(store.getState().tags?.[0]?.color).toBe('blue');
    await store.setTagColor(id, 'slate');
    expect((await loadTags(save.id))[0]).toEqual({ id, ...tagInput('Loans', 0), color: 'slate' });
    expect(store.getState().tags).toEqual(await loadTags(save.id));
  });

  it('setTagColor_KeepsTheColour_WhenTagThenRenamedOrArchived', async () => {
    const { save, store } = await startWithSave();
    await store.addTag('Loans');
    const id = store.getState().tags![0]!.id;
    await store.setTagColor(id, 'tan');

    await store.renameTag(id, 'Loaned out');
    await store.setTagArchived(id, true);
    expect((await loadTags(save.id))[0]).toMatchObject({ name: 'Loaned out', isArchived: true, color: 'tan' });
    expect(store.getState().tags?.[0]?.color).toBe('tan');
  });

  it('setTagArchived_TurnsDefaultOff', async () => {
    const { save, store } = await startWithSave();
    await store.addTag('Loans');
    const id = store.getState().tags![0]!.id;
    await store.setTagDefault(id, true);

    await store.setTagArchived(id, true);
    expect(store.getState().tags?.[0]).toMatchObject({ isArchived: true, isDefault: false });
    expect((await loadTags(save.id))[0]).toMatchObject({ isArchived: true, isDefault: false });
  });

  it('setTagDefault_Throws_WhenArchived', async () => {
    const { store } = await startWithSave();
    await store.addTag('Loans');
    const id = store.getState().tags![0]!.id;
    await store.setTagArchived(id, true);

    await expect(store.setTagDefault(id, true)).rejects.toThrow('An archived tag cannot be a default.');
  });

  it('moveTag_KeepsEveryMove_WhenMadeQuickly', async () => {
    const { save, store } = await startWithSave();
    await store.addTag('A');
    await store.addTag('B');
    await store.addTag('C');
    const c = store.getState().tags![2]!.id;

    await Promise.all([store.moveTag(c, 'up'), store.moveTag(c, 'up')]);
    expect(store.getState().tags?.map((t) => t.name)).toEqual(['C', 'A', 'B']);
    expect((await loadTags(save.id)).map((t) => t.name)).toEqual(['C', 'A', 'B']);
  });

  it('addTag_IsRefused_WhenSaveSwitchedBeforeItRuns', async () => {
    const a = await createSave('A');
    const b = await createSave('B');
    const store = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: a.id }));
    await store.start();

    const adding = store.addTag('Loans');
    const switching = store.selectSave(b.id);
    await expect(adding).rejects.toThrow('The save was switched, so the tag change was not saved.');
    await switching;
    expect(await loadTags(a.id)).toEqual([]);
    expect(await loadTags(b.id)).toEqual([]);
  });

  it('reloadPlayers_IncludesATagAddedJustBefore', async () => {
    const { store } = await startWithSave();
    const adding = store.addTag('Loans');
    await store.reloadPlayers();
    await adding;

    expect(store.getState().tags?.map((t) => t.name)).toEqual(['Loans']);
  });

  it('deleteTag_RemovesTheTag_WhenNoPlayerHasIt', async () => {
    const { save, store } = await startWithSave();
    await store.addTag('Loans');
    await store.deleteTag(store.getState().tags![0]!.id);

    expect(store.getState().tags).toEqual([]);
    expect(await loadTags(save.id)).toEqual([]);
  });

  it('deleteTag_RejectsAndKeepsTheTag_WhenAPlayerHasIt', async () => {
    const { save, store } = await startWithSave();
    await store.addTag('Loans');
    const id = store.getState().tags![0]!.id;
    await writePlayer(save.id, testPlayer('1', { tagIds: [id] }));

    await expect(store.deleteTag(id)).rejects.toThrow('1 player has this tag');
    expect(store.getState().tags?.map((t) => t.id)).toEqual([id]);
  });
});

describe('store import', () => {
  async function startWithSave() {
    const save = await createSave('A');
    const store = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: save.id }));
    await store.start();
    return { save, store };
  }

  function planFor(store: ReturnType<typeof createAppStore>, saveId: string, gameDate: string) {
    const p = testPlayer('7');
    const row = { uniqueId: p.uniqueId, name: p.name, positions: p.positions, positionList: p.positionList, isGoalkeeper: false, bestPos: p.bestPos, positionGroup: 'Wing', attrs: p.attrs };
    return planImport({
      kind: 'squad',
      players: [row],
      skipped: [],
      existing: store.getState().players ?? new Map(),
      gameDate,
      tagIds: [],
      importId: newImportId(saveId),
    });
  }

  it('importPlayers_WritesThenReloadsPlayersAndTheSave', async () => {
    const { save, store } = await startWithSave();
    await store.importPlayers(save.id, planFor(store, save.id, '2026-09-01'), 'squad.csv');

    const state = store.getState();
    expect([...(state.players?.keys() ?? [])]).toEqual(['7']);
    expect(state.status).toBe('ready');
    const listed = state.saves?.find((s) => s.id === save.id);
    expect(listed?.lastGameDate).toBe('2026-09-01');
    expect(typeof listed?.lastImportAt?.toMillis()).toBe('number');
  });

  it('importPlayers_KeepsTheLaterGameDate_WhenTheImportIsOlder', async () => {
    const { save, store } = await startWithSave();
    await store.importPlayers(save.id, planFor(store, save.id, '2026-10-01'), 'a.csv');
    await store.importPlayers(save.id, planFor(store, save.id, '2026-08-01'), 'b.csv');
    expect(store.getState().saves?.find((s) => s.id === save.id)?.lastGameDate).toBe('2026-10-01');
  });

  it('importPlayers_ReadsThePlayersAgain_WhenTheSaveFails', async () => {
    const { save, store } = await startWithSave();
    await writePlayer(save.id, testPlayer('8')); // written behind the store's back
    const plan = planFor(store, save.id, '2026-09-01');
    const bad = { ...plan, rows: plan.rows.map((r) => ({ ...r, write: { ...r.write!, status: 'loaned' as never } })) };

    await expect(store.importPlayers(save.id, bad, 'bad.csv')).rejects.toThrow('Player 7 was not saved');
    expect([...(store.getState().players?.keys() ?? [])]).toEqual(['8']);
  });

  it('importPlayers_IsRefused_WhenTheSaveIsNotCurrent', async () => {
    const { save, store } = await startWithSave();
    const other = await store.createSave('B');
    const plan = planFor(store, other.id, '2026-09-01');
    await expect(store.importPlayers(other.id, plan, 'x.csv')).rejects.toThrow(
      'The save was switched, so the import was not saved.',
    );
    await store.reloadPlayers();
    expect(store.getState().players?.size).toBe(0);
    expect(store.getState().currentSaveId).toBe(save.id);
  });
});

describe('store boards', () => {
  async function startWithSave() {
    const save = await createSave('A');
    const store = createAppStore(memoryStorage({ [CURRENT_SAVE_KEY]: save.id }));
    await store.start();
    return { save, store };
  }

  const empty = { cardView: 'roles' as const, snap: true, cards: {}, headings: [] };

  it('start_LeavesBoardsUnloaded', async () => {
    const { store } = await startWithSave();
    expect(store.getState().boards).toBeNull();
    expect(store.getState().boardsStatus).toBe('idle');
  });

  it('loadBoards_LoadsTheCurrentSavesBoardsOnce', async () => {
    const { save, store } = await startWithSave();
    const first = await storeBoard(save.id, { name: 'Depth', order: 0, ...empty });
    await store.loadBoards();
    // Written behind the store's back: a second load keeps what was loaded.
    await storeBoard(save.id, { name: 'Later', order: 1, ...empty });
    await store.loadBoards();

    expect(store.getState().boards).toEqual([first]);
    expect(store.getState().boardsStatus).toBe('ready');
  });

  it('loadBoards_ReadsTheNewSavesBoards_AfterASaveSwitch', async () => {
    const { save, store } = await startWithSave();
    await storeBoard(save.id, { name: 'Depth', order: 0, ...empty });
    await store.loadBoards();
    const other = await store.createSave('B');
    await store.selectSave(other.id);

    expect(store.getState().boards).toBeNull();
    await store.loadBoards();
    expect(store.getState().boards).toEqual([]);
  });

  it('createBoard_AddsATabAtTheEnd_AndReturnsItsId', async () => {
    const { save, store } = await startWithSave();
    await store.loadBoards();
    await store.createBoard('Depth');
    const id = await store.createBoard('Registration');

    expect(store.getState().boards?.map((b) => [b.name, b.order])).toEqual([
      ['Depth', 0],
      ['Registration', 1],
    ]);
    expect((await loadBoards(save.id)).map((b) => b.id)).toContain(id);
  });

  it('createBoard_IsRefused_BeforeBoardsLoad', async () => {
    const { store } = await startWithSave();
    await expect(store.createBoard('Depth')).rejects.toThrow('The boards have not loaded yet.');
  });

  it('renameBoard_AndSetBoardOptions_UpdateStoreAndFirestore', async () => {
    const { save, store } = await startWithSave();
    await store.loadBoards();
    const id = await store.createBoard('Depth');
    await store.renameBoard(id, 'Squad depth');
    await store.setBoardOptions(id, { snap: false });

    const expected = { id, name: 'Squad depth', order: 0, cardLayout: 2, snap: false, cards: {}, headings: [] };
    expect(store.getState().boards).toEqual([expected]);
    expect(await loadBoards(save.id)).toEqual([expected]);
  });

  it('setBoardOptions_SetsThenClearsTheBoardsTactic_InStoreAndFirestore', async () => {
    const { save, store } = await startWithSave();
    await store.loadBoards();
    const id = await store.createBoard('Depth');
    expect(store.getState().boards![0]).not.toHaveProperty('tacticId');

    await store.setBoardOptions(id, { tacticId: 't1' });
    expect(store.getState().boards![0]!.tacticId).toBe('t1');
    expect((await loadBoards(save.id))[0]!.tacticId).toBe('t1');

    await store.setBoardOptions(id, { tacticId: null });
    expect(store.getState().boards![0]).not.toHaveProperty('tacticId');
    expect((await loadBoards(save.id))[0]).not.toHaveProperty('tacticId');
  });

  it('moveBoard_ChangesTabOrder', async () => {
    const { save, store } = await startWithSave();
    await store.loadBoards();
    const a = await store.createBoard('A');
    const b = await store.createBoard('B');
    await store.moveBoard(b, 'left');

    expect(store.getState().boards?.map((x) => x.id)).toEqual([b, a]);
    expect((await loadBoards(save.id)).map((x) => x.id)).toEqual([b, a]);
  });

  it('deleteBoard_RemovesItFromStoreAndFirestore', async () => {
    const { save, store } = await startWithSave();
    await store.loadBoards();
    const a = await store.createBoard('A');
    await store.deleteBoard(a);

    expect(store.getState().boards).toEqual([]);
    expect(await loadBoards(save.id)).toEqual([]);
  });

  it('editBoard_RunsEditsInTurn_EachOnTheBoardTheLastLeft', async () => {
    const { save, store } = await startWithSave();
    await store.loadBoards();
    const id = await store.createBoard('Depth');
    // Started together, as quick drops would be: neither loses the other.
    await Promise.all([
      store.editBoard(id, () => placeCard('1', { x: 0, y: 0 })),
      store.editBoard(id, (b) => addHeading(b, 'h1', 'Keepers', { x: 0, y: -40 })),
      store.editBoard(id, (b) => addHeading(b, 'h2', 'Defence', { x: 220, y: -40 })),
    ]);

    const board = store.getState().boards?.[0];
    expect(board?.cards).toEqual({ '1': { x: 0, y: 0 } });
    expect(board?.headings.map((h) => h.text)).toEqual(['Keepers', 'Defence']);
    expect((await loadBoards(save.id))[0]).toEqual(board);
  });

  it('editBoard_LeavesTheBoard_WhenTheWriteFails', async () => {
    const { store } = await startWithSave();
    await store.loadBoards();
    const id = await store.createBoard('Depth');
    await expect(store.editBoard(id, () => placeCard('a/b', { x: 0, y: 0 }))).rejects.toThrow('The board was not changed');
    expect(store.getState().boards?.[0]?.cards).toEqual({});
  });

  describe('boards saved for the earlier card size', () => {
    // An old board: 200-wide cards, a view chosen, no layout marker.
    const old = { cardView: 'contract' as const, snap: false, cards: { a: { x: 200, y: 116 } }, headings: [{ id: 'h', text: 'GK', x: 100, y: 58 }] };
    const converted = { cardLayout: 2, snap: false, cards: { a: { x: 322, y: 176 } }, headings: [{ id: 'h', text: 'GK', x: 161, y: 88 }] };

    async function startWithOldBoard() {
      const { save, store } = await startWithSave();
      const board = await storeBoard(save.id, { name: 'Depth', order: 0, ...old });
      await store.loadBoards();
      return { save, store, id: board.id };
    }

    it('loadBoards_WritesNothing_ForAnOldBoard', async () => {
      const { save } = await startWithOldBoard();
      expect(await loadBoards(save.id)).toMatchObject([{ name: 'Depth', ...old }]);
    });

    it('editBoard_StoresTheConvertedPositionsAndMarker_OnTheFirstChange', async () => {
      const { save, store, id } = await startWithOldBoard();
      await store.editBoard(id, () => placeCard('b', { x: 0, y: 0 }));

      const stored = (await loadBoards(save.id))[0]!;
      expect(stored).toMatchObject({ ...converted, cards: { ...converted.cards, b: { x: 0, y: 0 } } });
      expect(stored).not.toHaveProperty('cardView');
      expect(store.getState().boards?.[0]).toEqual(stored);
    });

    it('editBoard_ConvertsOnce_WhenChangedAgain', async () => {
      const { save, store, id } = await startWithOldBoard();
      await store.editBoard(id, () => placeCard('b', { x: 0, y: 0 }));
      await store.editBoard(id, () => placeCard('c', { x: 20, y: 20 }));

      expect((await loadBoards(save.id))[0]?.cards).toEqual({ ...converted.cards, b: { x: 0, y: 0 }, c: { x: 20, y: 20 } });
    });

    it('editBoard_WritesNothing_WhenTheChangeIsEmpty', async () => {
      const { save, store, id } = await startWithOldBoard();
      await store.editBoard(id, () => ({}));
      expect(await loadBoards(save.id)).toMatchObject([{ ...old }]);
    });

    it('editBoard_ConvertsHeadingsTheChangeDidNotTouch', async () => {
      const { save, store, id } = await startWithOldBoard();
      await store.editBoard(id, (b) => addHeading(b, 'h2', 'Defence', { x: 0, y: 0 }));

      const stored = (await loadBoards(save.id))[0]!;
      expect(stored.headings).toEqual([...converted.headings, { id: 'h2', text: 'Defence', x: 0, y: 0 }]);
      expect(stored.cards).toEqual(converted.cards);
    });

    it('renameBoard_StoresTheConvertedLayout', async () => {
      const { save, store, id } = await startWithOldBoard();
      await store.renameBoard(id, 'Squad depth');
      expect(await loadBoards(save.id)).toMatchObject([{ name: 'Squad depth', ...converted }]);
    });

    it('setBoardOptions_StoresTheConvertedLayout_WithSnapAsItWas', async () => {
      const { save, store, id } = await startWithOldBoard();
      await store.setBoardOptions(id, { snap: true });
      const stored = (await loadBoards(save.id))[0]!;
      // Converted before snapping was turned on, so the owner's arrangement is not rounded.
      expect(stored).toMatchObject({ ...converted, snap: true });
    });

    it('moveBoard_StoresTheConvertedLayout_OfTheBoardsWhoseOrderChanges', async () => {
      const { save, store } = await startWithSave();
      const { id } = await storeBoard(save.id, { name: 'Depth', order: 0, ...old });
      const second = await storeBoard(save.id, { name: 'Second', order: 1, ...old });
      await store.loadBoards();
      await store.moveBoard(second.id, 'left');

      const stored = await loadBoards(save.id);
      expect(stored.map((b) => [b.id, b.order, b.cardLayout])).toEqual([
        [second.id, 0, 2],
        [id, 1, 2],
      ]);
    });

    it('deleteBoard_WritesNoConversion', async () => {
      const { save, store, id } = await startWithOldBoard();
      await store.deleteBoard(id);
      expect(await loadBoards(save.id)).toEqual([]);
    });
  });

  it('loadBoards_ReadsOnce_WhenCalledTwiceAtOnce', async () => {
    const { save, store } = await startWithSave();
    const first = await storeBoard(save.id, { name: 'Depth', order: 0, ...empty });
    await Promise.all([store.loadBoards(), store.loadBoards()]);
    expect(store.getState().boards).toEqual([first]);
  });

  it('loadBoards_KeepsTheBoards_WhenPlayersReload', async () => {
    const { store } = await startWithSave();
    await store.loadBoards();
    await store.createBoard('Depth');
    await store.reloadPlayers();
    expect(store.getState().boards?.map((b) => b.name)).toEqual(['Depth']);
  });

  it('loadBoards_ReportsTheError_WhenTheReadFails', async () => {
    const { store } = await startWithSave();
    await signOutTestUser();
    try {
      await store.loadBoards();
      expect(store.getState().boardsStatus).toBe('error');
      expect(store.getState().boards).toBeNull();
    } finally {
      await signInAs();
    }
  });

  it('editBoard_IsRefused_WhenSaveSwitchedBeforeItRuns', async () => {
    const { save, store } = await startWithSave();
    await store.loadBoards();
    const id = await store.createBoard('Depth');
    const other = await store.createSave('B');
    // The edit is queued, and the save switches before it runs.
    const queued = store.editBoard(id, () => placeCard('1', { x: 0, y: 0 }));
    const switched = store.selectSave(other.id);
    await expect(queued).rejects.toThrow('The save was switched, so the board change was not saved.');
    await switched;
    expect((await loadBoards(save.id))[0]?.cards).toEqual({});
  });

  it('editPlayer_TakesTheirCardOffTheLoadedBoards_WhenReleased', async () => {
    const { save, store } = await startWithSave();
    await writePlayer(save.id, testPlayer('1'));
    await writePlayer(save.id, testPlayer('2'));
    await store.reloadPlayers();
    await store.loadBoards();
    const id = await store.createBoard('Depth');
    await store.editBoard(id, () => ({ place: { '1': { x: 0, y: 0 }, '2': { x: 220, y: 0 } } }));

    await store.editPlayer('1', () => ({ status: 'released' }));

    expect(Object.keys(store.getState().boards?.[0]?.cards ?? {})).toEqual(['2']);
    expect(Object.keys((await loadBoards(save.id))[0]?.cards ?? {})).toEqual(['2']);
  });

  it('editPlayer_KeepsTheirCard_WhenStatusStaysOnBoards', async () => {
    const { save, store } = await startWithSave();
    await writePlayer(save.id, testPlayer('1'));
    await store.reloadPlayers();
    await store.loadBoards();
    const id = await store.createBoard('Depth');
    await store.editBoard(id, () => ({ place: { '1': { x: 0, y: 0 } } }));

    await store.editPlayer('1', () => ({ status: 'scouted' }));

    expect(Object.keys(store.getState().boards?.[0]?.cards ?? {})).toEqual(['1']);
  });

  it('editPlayer_TakesTheirCardOffTheBoards_WhenReleasedWhileTheBoardsLoad', async () => {
    const { save, store } = await startWithSave();
    await writePlayer(save.id, testPlayer('1'));
    await storeBoard(save.id, { name: 'Depth', order: 0, ...empty, cards: { '1': { x: 0, y: 0 } } });
    await store.reloadPlayers();

    // The load starts first, so it can read the board before the release removes the card.
    const loading = store.loadBoards();
    await store.editPlayer('1', () => ({ status: 'released' }));
    await loading;

    expect(store.getState().boards?.[0]?.cards).toEqual({});
  });

  it('deletePlayer_TakesTheirCardOffTheLoadedBoards', async () => {
    const { save, store } = await startWithSave();
    await writePlayer(save.id, testPlayer('1'));
    await store.reloadPlayers();
    await store.loadBoards();
    const id = await store.createBoard('Depth');
    await store.editBoard(id, () => ({ place: { '1': { x: 0, y: 0 } } }));

    await store.deletePlayer('1');

    expect(store.getState().boards?.[0]?.cards).toEqual({});
    expect((await loadBoards(save.id))[0]?.cards).toEqual({});
  });

  it('editBoard_WritesNothing_WhenTheEditIsEmpty', async () => {
    const { store } = await startWithSave();
    await store.loadBoards();
    const id = await store.createBoard('Depth');
    await expect(store.editBoard(id, () => ({}))).resolves.toBeUndefined();
  });
});
