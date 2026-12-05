import { doc, getDoc, setDoc } from 'firebase/firestore';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { tagColor } from '../components/tagColor';
import { firebase } from './firebase';
import { writePlayer } from './players';
import { createSave } from './saves';
import { countPlayersWithTag, createTag, deleteTag, loadTags, reorderTags, TagInUseError, updateTag } from './tags';
import { clearFirestore, signInAs, signOutTestUser } from './testing/emulator';
import { testPlayer } from './testing/fixtures';
import type { Tag, TagColor } from './types';

// Runs against the Auth and Firestore emulators, through the real firestore.rules.

beforeEach(async () => {
  await clearFirestore();
  await signInAs();
});

afterAll(async () => {
  await signOutTestUser();
});

function newTag(name: string, order: number): Tag {
  return { name, isDefault: false, isArchived: false, order };
}

describe('tags', () => {
  it('createTag_StoresTheTagAndReturnsItsId', async () => {
    const save = await createSave('A');
    const created = await createTag(save.id, newTag('First Team', 0));

    expect(created).toEqual({ id: created.id, name: 'First Team', isDefault: false, isArchived: false, order: 0 });
    const snap = await getDoc(doc(firebase().db, 'saves', save.id, 'tags', created.id));
    expect(snap.data()).toEqual({ name: 'First Team', isDefault: false, isArchived: false, order: 0 });
  });

  it('createTag_StoresNoColourField_WhenTagHasNone', async () => {
    const save = await createSave('A');
    const created = await createTag(save.id, { ...newTag('Loans', 0), color: undefined });

    const snap = await getDoc(doc(firebase().db, 'saves', save.id, 'tags', created.id));
    expect(Object.keys(snap.data()!)).not.toContain('color');
    expect(Object.keys(created)).not.toContain('color');
  });

  it('createTag_StoresTheColour_WhenTagHasOne', async () => {
    const save = await createSave('A');
    const created = await createTag(save.id, { ...newTag('Loans', 0), color: 'pink' });

    expect(await loadTags(save.id)).toEqual([{ ...created, color: 'pink' }]);
  });

  it('updateTag_WritesOnlyTheColour_WhenColourNamed', async () => {
    const save = await createSave('A');
    const created = await createTag(save.id, newTag('Loans', 0));
    // The caller's copy is out of date in every other field.
    await updateTag(save.id, { ...created, name: 'Old name', order: 9, color: 'lime' }, ['color']);

    expect(await loadTags(save.id)).toEqual([{ ...created, color: 'lime' }]);
  });

  it('updateTag_Throws_WhenColourUnknown', async () => {
    const save = await createSave('A');
    const created = await createTag(save.id, newTag('Loans', 0));

    await expect(updateTag(save.id, { ...created, color: 'violet' as TagColor }, ['color'])).rejects.toThrow(
      'The tag was not saved: color must be one of the palette colours.',
    );
    expect(await loadTags(save.id)).toEqual([created]);
  });

  it('loadTags_ReadsAsTeal_WhenStoredTagHasNoColour', async () => {
    const save = await createSave('A');
    // As written before tags had colours.
    await setDoc(doc(firebase().db, 'saves', save.id, 'tags', 'old'), newTag('Loans', 0));

    const [loaded] = await loadTags(save.id);
    expect(loaded).toEqual({ id: 'old', ...newTag('Loans', 0) });
    expect(tagColor(loaded!)).toBe('teal');
  });

  it('createTag_Throws_WhenTagInvalid', async () => {
    const save = await createSave('A');
    await expect(createTag(save.id, { ...newTag('Loans', 0), isDefault: true, isArchived: true })).rejects.toThrow(
      'The tag was not saved: an archived tag cannot be a default.',
    );
    expect(await loadTags(save.id)).toEqual([]);
  });

  it('loadTags_ReturnsTheSavesTagsInOrder', async () => {
    const a = await createSave('A');
    const b = await createSave('B');
    const second = await createTag(a.id, newTag('Second', 1));
    const first = await createTag(a.id, newTag('First', 0));
    await createTag(b.id, newTag('Other save', 0));

    expect((await loadTags(a.id)).map((t) => t.id)).toEqual([first.id, second.id]);
  });

  it('updateTag_WritesTheNamedFields', async () => {
    const save = await createSave('A');
    const created = await createTag(save.id, newTag('Loans', 0));
    await updateTag(save.id, { ...created, name: 'Loaned out', isArchived: true }, ['name', 'isArchived']);

    expect(await loadTags(save.id)).toEqual([{ ...created, name: 'Loaned out', isArchived: true }]);
  });

  it('updateTag_LeavesOtherFields_WhenWrittenFromAnOlderCopy', async () => {
    const save = await createSave('A');
    const created = await createTag(save.id, newTag('Loans', 0));
    await updateTag(save.id, { ...created, isArchived: true }, ['isArchived']);

    // A rename made from the copy taken before archiving does not undo the archive.
    await updateTag(save.id, { ...created, name: 'Loaned out' }, ['name']);
    expect(await loadTags(save.id)).toEqual([{ ...created, name: 'Loaned out', isArchived: true }]);
  });

  it('updateTag_Throws_WhenTagInvalid', async () => {
    const save = await createSave('A');
    const created = await createTag(save.id, newTag('Loans', 0));
    await expect(updateTag(save.id, { ...created, name: '  ' }, ['name'])).rejects.toThrow(
      'The tag was not saved: name must not be blank.',
    );
    expect(await loadTags(save.id)).toEqual([created]);
  });

  it('updateTag_Throws_WhenTagDeleted', async () => {
    const save = await createSave('A');
    const created = await createTag(save.id, newTag('Loans', 0));
    await deleteTag(save.id, created.id);

    await expect(updateTag(save.id, { ...created, name: 'Back' }, ['name'])).rejects.toMatchObject({ code: 'not-found' });
    expect(await loadTags(save.id)).toEqual([]);
  });

  it('reorderTags_WritesEveryNewOrder', async () => {
    const save = await createSave('A');
    const a = await createTag(save.id, newTag('A', 0));
    const b = await createTag(save.id, newTag('B', 1));
    await reorderTags(save.id, [
      { id: b.id, order: 0 },
      { id: a.id, order: 1 },
    ]);

    expect((await loadTags(save.id)).map((t) => [t.id, t.order])).toEqual([
      [b.id, 0],
      [a.id, 1],
    ]);
  });

  it('countPlayersWithTag_CountsOnlyPlayersWithTheTag', async () => {
    const save = await createSave('A');
    const tag = await createTag(save.id, newTag('Loans', 0));
    await writePlayer(save.id, testPlayer('1', { tagIds: [tag.id] }));
    await writePlayer(save.id, testPlayer('2', { tagIds: [tag.id, 'other'] }));
    await writePlayer(save.id, testPlayer('3'));

    expect(await countPlayersWithTag(save.id, tag.id)).toBe(2);
  });

  it('deleteTag_RemovesTheTag_WhenNoPlayerHasIt', async () => {
    const save = await createSave('A');
    const tag = await createTag(save.id, newTag('Loans', 0));
    await deleteTag(save.id, tag.id);

    expect(await loadTags(save.id)).toEqual([]);
  });

  it('deleteTag_ThrowsTagInUseError_WhenAPlayerHasIt', async () => {
    const save = await createSave('A');
    const tag = await createTag(save.id, newTag('Loans', 0));
    await writePlayer(save.id, testPlayer('1', { tagIds: [tag.id] }));

    const error = await deleteTag(save.id, tag.id).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TagInUseError);
    expect((error as TagInUseError).count).toBe(1);
    expect((error as Error).message).toBe('1 player has this tag, so it cannot be deleted. Archive it instead.');
    expect(await loadTags(save.id)).toEqual([tag]);
  });

  it('loadTags_IsRefused_WhenSignedInAsAnotherAccount', async () => {
    const save = await createSave('A');
    await signInAs('someone.else@example.com');
    await expect(loadTags(save.id)).rejects.toMatchObject({ code: 'permission-denied' });
  });
});
