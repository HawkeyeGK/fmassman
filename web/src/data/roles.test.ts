import { doc, getDoc, setDoc } from 'firebase/firestore';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { firebase } from './firebase';
import { baselineRoles, setPreferred } from './roleConfig';
import { InvalidStoredRolesError, loadRoles, loadStoredRolesUnchecked, saveRoles } from './roles';
import { clearFirestore, signInAs, signOutTestUser } from './testing/emulator';

// Runs against the Auth and Firestore emulators, through the real firestore.rules.

beforeEach(async () => {
  await clearFirestore();
  await signInAs();
});

afterAll(async () => {
  await signOutTestUser();
});

describe('roles', () => {
  it('loadRoles_ReturnsBaselineWithoutWriting_WhenNothingStored', async () => {
    expect(await loadRoles()).toEqual(baselineRoles());
    expect((await getDoc(doc(firebase().db, 'config', 'roles'))).exists()).toBe(false);
  });

  it('saveRoles_StoresRolesWithServerUpdatedAt', async () => {
    const roles = setPreferred(baselineRoles(), baselineRoles()[0]!.id, true);
    await saveRoles(roles);

    expect(await loadRoles()).toEqual(roles);
    const snap = await getDoc(doc(firebase().db, 'config', 'roles'));
    expect(typeof snap.get('updatedAt').toMillis()).toBe('number');
  });

  it('saveRoles_Throws_WhenRolesInvalid', async () => {
    const [first, ...rest] = baselineRoles();
    const bad = [{ ...first!, weights: { Finishing: 11 } }, ...rest];
    await expect(saveRoles(bad)).rejects.toThrow(`Roles were not saved: ${first!.name} (${first!.id}): Finishing must be a whole number from 1 to 10.`);
    expect((await getDoc(doc(firebase().db, 'config', 'roles'))).exists()).toBe(false);
  });

  it('loadRoles_ThrowsInvalidRolesError_WhenStoredRolesInvalid', async () => {
    await setDoc(doc(firebase().db, 'config', 'roles'), { roles: 'not a list' });
    const error = await loadRoles().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(InvalidStoredRolesError);
    expect((error as Error).message).toBe('The stored roles are not valid: roles must be a list.');
  });

  it('loadStoredRolesUnchecked_ReturnsTheStoredList', async () => {
    await setDoc(doc(firebase().db, 'config', 'roles'), { roles: [{ id: 'a', preferred: true }] });
    expect(await loadStoredRolesUnchecked()).toEqual([{ id: 'a', preferred: true }]);
  });

  it('loadStoredRolesUnchecked_ReturnsUndefined_WhenNothingStored', async () => {
    expect(await loadStoredRolesUnchecked()).toBeUndefined();
  });

  it('loadRoles_IsRefused_WhenSignedInAsAnotherAccount', async () => {
    await signInAs('someone.else@example.com');
    await expect(loadRoles()).rejects.toMatchObject({ code: 'permission-denied' });
  });
});
