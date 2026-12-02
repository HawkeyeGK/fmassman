import { doc, setDoc } from 'firebase/firestore';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { firebase } from './firebase';
import { createSave, listSaves, normalizeSaveName, renameSave } from './saves';
import { clearFirestore, signInAs, signOutTestUser } from './testing/emulator';

// Runs against the Auth and Firestore emulators, through the real firestore.rules.

beforeEach(async () => {
  await clearFirestore();
  await signInAs();
});

afterAll(async () => {
  await signOutTestUser();
});

describe('normalizeSaveName', () => {
  it('normalizeSaveName_TrimsSpaces', () => {
    expect(normalizeSaveName('  Wrexham 2026 ')).toBe('Wrexham 2026');
  });

  it('normalizeSaveName_ReturnsNull_WhenBlank', () => {
    expect(normalizeSaveName('')).toBeNull();
    expect(normalizeSaveName('   ')).toBeNull();
  });
});

describe('saves', () => {
  it('createSave_StoresTrimmedNameAndServerCreatedAt', async () => {
    const created = await createSave('  Wrexham 2026  ');
    expect(created.name).toBe('Wrexham 2026');
    expect(created.id).not.toBe('');
    expect(typeof created.createdAt.toMillis()).toBe('number');

    const listed = await listSaves();
    expect(listed).toHaveLength(1);
    expect(listed[0]?.id).toBe(created.id);
    expect(listed[0]?.name).toBe('Wrexham 2026');
  });

  it('createSave_Throws_WhenNameBlank', async () => {
    await expect(createSave('  ')).rejects.toThrow('A save needs a name.');
    expect(await listSaves()).toHaveLength(0);
  });

  it('listSaves_ReturnsOldestFirst', async () => {
    const first = await createSave('First');
    const second = await createSave('Second');
    const third = await createSave('Third');
    expect((await listSaves()).map((s) => s.id)).toEqual([first.id, second.id, third.id]);
  });

  it('listSaves_ListsSaveFirst_WhenCreatedAtMissing', async () => {
    const made = await createSave('Made in the app');
    await setDoc(doc(firebase().db, 'saves', 'by-hand'), { name: 'Written by hand' });
    expect((await listSaves()).map((s) => s.id)).toEqual(['by-hand', made.id]);
  });

  it('renameSave_ChangesOnlyTheName', async () => {
    const created = await createSave('Old name');
    expect(await renameSave(created.id, ' New name ')).toBe('New name');

    const [listed] = await listSaves();
    expect(listed?.name).toBe('New name');
    expect(listed?.createdAt.toMillis()).toBe(created.createdAt.toMillis());
  });

  it('renameSave_Throws_WhenNameBlank', async () => {
    const created = await createSave('Keep me');
    await expect(renameSave(created.id, '')).rejects.toThrow('A save needs a name.');
    expect((await listSaves())[0]?.name).toBe('Keep me');
  });

  it('listSaves_IsRefused_WhenSignedInAsAnotherAccount', async () => {
    await signInAs('someone.else@example.com');
    await expect(listSaves()).rejects.toMatchObject({ code: 'permission-denied' });
  });
});
