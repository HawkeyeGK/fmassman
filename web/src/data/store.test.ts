import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { writePlayer } from './players';
import { createSave } from './saves';
import { CURRENT_SAVE_KEY, createAppStore } from './store';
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
