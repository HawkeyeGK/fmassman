import { doc, getDoc, setDoc } from 'firebase/firestore';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { firebase } from './firebase';
import { loadTactics, saveTactics } from './tactics';
import { clearFirestore, signInAs, signOutTestUser } from './testing/emulator';
import type { Tactic } from './types';

// Runs against the Auth and Firestore emulators, through the real firestore.rules.

beforeEach(async () => {
  await clearFirestore();
  await signInAs();
});

afterAll(async () => {
  await signOutTestUser();
});

const press: Tactic = { id: 'a', name: 'Gegenpress', inRoles: ['x'], outRoles: ['y'] };

describe('tactics', () => {
  it('loadTactics_ReturnsEmpty_WhenNothingStored', async () => {
    expect(await loadTactics()).toEqual([]);
  });

  it('saveTactics_StoresTacticsWithServerUpdatedAt', async () => {
    await saveTactics([press]);
    expect(await loadTactics()).toEqual([press]);
    const snap = await getDoc(doc(firebase().db, 'config', 'tactics'));
    expect(typeof snap.get('updatedAt').toMillis()).toBe('number');
  });

  it('saveTactics_StoresAnEmptyList_WhenTheLastTacticIsDeleted', async () => {
    await saveTactics([press]);
    await saveTactics([]);
    expect(await loadTactics()).toEqual([]);
  });

  it('saveTactics_Throws_WhenTacticsInvalid', async () => {
    await expect(saveTactics([press, { ...press, id: 'b' }])).rejects.toThrow(
      'Tactics were not saved: Gegenpress (b): name is used more than once.',
    );
    expect((await getDoc(doc(firebase().db, 'config', 'tactics'))).exists()).toBe(false);
  });

  it('loadTactics_Throws_WhenStoredTacticsInvalid', async () => {
    await setDoc(doc(firebase().db, 'config', 'tactics'), { tactics: 'nope' });
    await expect(loadTactics()).rejects.toThrow('The stored tactics are not valid: tactics must be a list.');
  });

  it('loadTactics_IsRefused_WhenSignedInAsAnotherAccount', async () => {
    await signInAs('someone.else@example.com');
    await expect(loadTactics()).rejects.toMatchObject({ code: 'permission-denied' });
  });
});
