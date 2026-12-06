import { doc, getDoc } from 'firebase/firestore';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { BoardFields } from './boardConfig';
import { createBoard, deleteBoard, editBoardItems, loadBoards, reorderBoards, saveConvertedLayout, updateBoard } from './boards';
import { convertBoardLayout } from './boardLayout';
import { firebase } from './firebase';
import { createSave } from './saves';
import { clearFirestore, signInAs, signOutTestUser } from './testing/emulator';

// Runs against the Auth and Firestore emulators, through the real firestore.rules.

beforeEach(async () => {
  await clearFirestore();
  await signInAs();
});

afterAll(async () => {
  await signOutTestUser();
});

function fields(name: string, order: number, overrides: Partial<BoardFields> = {}): BoardFields {
  return { name, order, cardView: 'roles', snap: true, cards: {}, headings: [], ...overrides };
}

async function stored(saveId: string, boardId: string) {
  return (await getDoc(doc(firebase().db, 'saves', saveId, 'boards', boardId))).data();
}

describe('boards', () => {
  it('createBoard_StoresTheLayoutMarkerAndNoCardView_ForANewBoard', async () => {
    const save = await createSave('A');
    const created = await createBoard(save.id, { name: 'New', order: 0, cardLayout: 2, snap: true, cards: {}, headings: [] });
    const data = await stored(save.id, created.id);
    expect(data?.cardLayout).toBe(2);
    expect(data).not.toHaveProperty('cardView');
  });

  it('saveConvertedLayout_WritesPositionsAndMarker_AndRemovesCardView', async () => {
    const save = await createSave('A');
    const old = await createBoard(
      save.id,
      fields('Depth', 0, { cardView: 'registration', snap: false, cards: { a: { x: 200, y: 98 }, 'b.c': { x: 0, y: 0 } }, headings: [{ id: 'h', text: 'GK', x: 100, y: 49 }] }),
    );
    await saveConvertedLayout(save.id, convertBoardLayout(old));

    const data = await stored(save.id, old.id);
    expect(data?.cards).toEqual({ a: { x: 322, y: 176 }, 'b.c': { x: 0, y: 0 } });
    expect(data?.headings).toEqual([{ id: 'h', text: 'GK', x: 161, y: 88 }]);
    expect(data?.cardLayout).toBe(2);
    expect(data).not.toHaveProperty('cardView');
    expect(data?.name).toBe('Depth');
    expect(data?.snap).toBe(false);
  });

  it('saveConvertedLayout_Throws_WhenTheBoardIsNotConverted', async () => {
    const save = await createSave('A');
    const old = await createBoard(save.id, fields('Depth', 0));
    await expect(saveConvertedLayout(save.id, old)).rejects.toThrow('its layout has not been converted');
    expect((await stored(save.id, old.id))?.cardView).toBe('roles');
  });

  it('saveConvertedLayout_Throws_WhenBoardDeleted', async () => {
    const save = await createSave('A');
    const old = await createBoard(save.id, fields('Depth', 0));
    await deleteBoard(save.id, old.id);
    await expect(saveConvertedLayout(save.id, convertBoardLayout(old))).rejects.toThrow();
    expect(await loadBoards(save.id)).toEqual([]);
  });

  it('saveConvertedLayout_LeavesACardPlacedMeanwhile_AsStored', async () => {
    const save = await createSave('A');
    const old = await createBoard(save.id, fields('Depth', 0, { cards: { a: { x: 200, y: 98 } } }));
    await editBoardItems(save.id, old.id, { place: { late: { x: 5, y: 5 } } });
    await saveConvertedLayout(save.id, convertBoardLayout(old));
    expect((await stored(save.id, old.id))?.cards).toEqual({ a: { x: 320, y: 180 }, late: { x: 5, y: 5 } });
  });

  it('createBoard_StoresTheFieldsWithAServerTime', async () => {
    const save = await createSave('A');
    const created = await createBoard(save.id, fields('Squad depth', 0));

    expect(created).toEqual({ id: created.id, ...fields('Squad depth', 0) });
    const data = await stored(save.id, created.id);
    expect(data).toMatchObject(fields('Squad depth', 0));
    expect(data?.updatedAt?.toMillis()).toBeGreaterThan(0);
  });

  it('createBoard_Throws_WhenBoardInvalid', async () => {
    const save = await createSave('A');
    await expect(createBoard(save.id, fields(' ', 0))).rejects.toThrow('The board was not saved: name must not be blank.');
    expect(await loadBoards(save.id)).toEqual([]);
  });

  it('loadBoards_ReturnsTheSavesBoardsInTabOrder_WithoutUpdatedAt', async () => {
    const a = await createSave('A');
    const b = await createSave('B');
    const second = await createBoard(a.id, fields('Registration', 1));
    const first = await createBoard(a.id, fields('Squad depth', 0));
    await createBoard(b.id, fields('Other save', 0));

    const list = await loadBoards(a.id);
    expect(list).toEqual([first, second]);
    expect(list[0]).not.toHaveProperty('updatedAt');
  });

  it('updateBoard_WritesOnlyTheNamedFields', async () => {
    const save = await createSave('A');
    const created = await createBoard(save.id, fields('Squad depth', 0));
    await updateBoard(save.id, { ...created, snap: false }, ['snap']);
    // A rename made from the copy taken before the snap change does not undo it.
    await updateBoard(save.id, { ...created, name: 'Depth' }, ['name']);

    expect(await loadBoards(save.id)).toEqual([{ ...created, name: 'Depth', snap: false }]);
  });

  it('updateBoard_Throws_WhenBoardDeleted', async () => {
    const save = await createSave('A');
    const created = await createBoard(save.id, fields('Squad depth', 0));
    await deleteBoard(save.id, created.id);
    await expect(updateBoard(save.id, { ...created, name: 'Depth' }, ['name'])).rejects.toThrow();
    expect(await loadBoards(save.id)).toEqual([]);
  });

  it('reorderBoards_WritesTheOrdersTogether', async () => {
    const save = await createSave('A');
    const a = await createBoard(save.id, fields('A', 0));
    const b = await createBoard(save.id, fields('B', 1));
    await reorderBoards(save.id, [
      { id: b.id, order: 0 },
      { id: a.id, order: 1 },
    ]);

    expect((await loadBoards(save.id)).map((x) => x.id)).toEqual([b.id, a.id]);
  });

  it('editBoardItems_PlacesMovesAndRemovesCards_LeavingOthers', async () => {
    const save = await createSave('A');
    const created = await createBoard(save.id, fields('Depth', 0, { cards: { '1': { x: 0, y: 0 }, '2': { x: 20, y: 0 } } }));
    await editBoardItems(save.id, created.id, { place: { '1': { x: 40, y: 60 }, '3': { x: 0, y: 120 } }, remove: ['2'] });

    const data = await stored(save.id, created.id);
    expect(data?.cards).toEqual({ '1': { x: 40, y: 60 }, '3': { x: 0, y: 120 } });
  });

  it('editBoardItems_HandlesPlayerIdsWithDots', async () => {
    // A player id is a field name here, so it must not be read as a path.
    const save = await createSave('A');
    const created = await createBoard(save.id, fields('Depth', 0));
    await editBoardItems(save.id, created.id, { place: { 'a.b': { x: 20, y: 20 } } });

    expect((await stored(save.id, created.id))?.cards).toEqual({ 'a.b': { x: 20, y: 20 } });
  });

  it('editBoardItems_ReplacesHeadings_AndKeepsOnlyTheirFields', async () => {
    const save = await createSave('A');
    const created = await createBoard(save.id, fields('Depth', 0));
    const extra = { id: 'h1', text: 'Keepers', x: 0, y: 0, colour: 'red' };
    await editBoardItems(save.id, created.id, { headings: [extra] });

    expect((await stored(save.id, created.id))?.headings).toEqual([{ id: 'h1', text: 'Keepers', x: 0, y: 0 }]);
  });

  it('editBoardItems_Throws_WhenEditInvalid', async () => {
    const save = await createSave('A');
    const created = await createBoard(save.id, fields('Depth', 0));
    await expect(editBoardItems(save.id, created.id, { place: { '1': { x: Number.POSITIVE_INFINITY, y: 0 } } })).rejects.toThrow(
      'The board was not changed: card 1 must have a position within 1000000 of the origin.',
    );
    await expect(editBoardItems(save.id, created.id, {})).rejects.toThrow('The board was not changed: nothing to change.');
  });

  it('editBoardItems_Throws_WhenBoardDeleted', async () => {
    const save = await createSave('A');
    const created = await createBoard(save.id, fields('Depth', 0));
    await deleteBoard(save.id, created.id);
    await expect(editBoardItems(save.id, created.id, { place: { '1': { x: 0, y: 0 } } })).rejects.toThrow();
    expect(await loadBoards(save.id)).toEqual([]);
  });

  it('deleteBoard_RemovesOnlyThatBoard', async () => {
    const save = await createSave('A');
    const a = await createBoard(save.id, fields('A', 0));
    const b = await createBoard(save.id, fields('B', 1));
    await deleteBoard(save.id, a.id);

    expect(await loadBoards(save.id)).toEqual([b]);
  });

  it('deleteBoard_Throws_WhenIdUnusable', async () => {
    const save = await createSave('A');
    await expect(deleteBoard(save.id, 'a/b')).rejects.toThrow('That board id cannot be used.');
  });

  it('createBoard_StoresNoTacticId_WhenTheBoardHasNone', async () => {
    const save = await createSave('A');
    const created = await createBoard(save.id, fields('A', 0));
    expect(await stored(save.id, created.id)).not.toHaveProperty('tacticId');
  });

  it('updateBoard_StoresTheTacticId_ThenRemovesItWhenCleared', async () => {
    const save = await createSave('A');
    const created = await createBoard(save.id, fields('A', 0));
    await updateBoard(save.id, { ...created, tacticId: 't1' }, ['tacticId']);
    expect((await stored(save.id, created.id))?.tacticId).toBe('t1');
    expect((await loadBoards(save.id))[0]!.tacticId).toBe('t1');

    await updateBoard(save.id, created, ['tacticId']);
    expect(await stored(save.id, created.id)).not.toHaveProperty('tacticId');
  });

  it('updateBoard_WritingSnap_LeavesTheTacticAsStored', async () => {
    const save = await createSave('A');
    const created = await createBoard(save.id, fields('A', 0, { tacticId: 't1' }));
    await updateBoard(save.id, { ...created, snap: false }, ['snap']);
    const data = await stored(save.id, created.id);
    expect(data?.tacticId).toBe('t1');
    expect(data?.snap).toBe(false);
  });

  it('updateBoard_Throws_WhenTheTacticIdCannotBeUsed', async () => {
    const save = await createSave('A');
    const created = await createBoard(save.id, fields('A', 0));
    await expect(updateBoard(save.id, { ...created, tacticId: 'a/b' }, ['tacticId'])).rejects.toThrow('tactic id cannot be used');
    await expect(createBoard(save.id, fields('B', 1, { tacticId: ' ' }))).rejects.toThrow('tactic id cannot be used');
  });
});
