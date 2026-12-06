import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import type { BoardFields } from './boardConfig';
import { createBoard, loadBoards } from './boards';
import { firebase } from './firebase';
import { deletePlayer, loadPlayers, updatePlayer, writePlayer } from './players';
import { createSave } from './saves';
import { clearFirestore, signInAs, signOutTestUser } from './testing/emulator';
import { testPlayer } from './testing/fixtures';

// Runs against the Auth and Firestore emulators, through the real firestore.rules.

let saveId: string;

beforeEach(async () => {
  await clearFirestore();
  await signInAs();
  saveId = (await createSave('Test save')).id;
});

afterAll(async () => {
  await signOutTestUser();
});

describe('players', () => {
  it('writePlayer_StoresPlayerWithServerUpdatedAt', async () => {
    const stored = await writePlayer(saveId, testPlayer('101'));
    expect(stored.uniqueId).toBe('101');
    expect(stored.attrs.Pace).toEqual({ lo: 13, hi: 18 });
    expect(typeof stored.updatedAt.toMillis()).toBe('number');
  });

  it('writePlayer_ReplacesTheWholePlayer', async () => {
    await writePlayer(saveId, testPlayer('101', { personality: 'Driven' }));
    const { personality: _dropped, ...withoutPersonality } = testPlayer('101', { status: 'released' });
    await writePlayer(saveId, withoutPersonality);

    const [player] = await loadPlayers(saveId);
    expect(player?.status).toBe('released');
    expect(player?.personality).toBeUndefined();
  });

  it('writePlayer_Throws_WhenAttributesInvalid', async () => {
    const bad = testPlayer('101', { attrs: { ...testPlayer('101').attrs, Pace: 25 } });
    await expect(writePlayer(saveId, bad)).rejects.toThrow('Player 101 was not saved: Pace must be a whole number from 1 to 20.');
    expect(await loadPlayers(saveId)).toEqual([]);
  });

  it('loadPlayers_ReturnsOnlyThatSavesPlayers', async () => {
    const otherSaveId = (await createSave('Other save')).id;
    await writePlayer(saveId, testPlayer('101'));
    await writePlayer(saveId, testPlayer('102'));
    await writePlayer(otherSaveId, testPlayer('101', { name: 'Someone else' }));

    const players = await loadPlayers(saveId);
    expect(players.map((p) => p.uniqueId).sort()).toEqual(['101', '102']);
    expect(players.find((p) => p.uniqueId === '101')?.name).toBe('Player 101');
  });

  it('loadPlayers_ReturnsEmpty_WhenSaveHasNoPlayers', async () => {
    expect(await loadPlayers(saveId)).toEqual([]);
  });

  it('updatePlayer_ChangesOnlyTheGivenFields', async () => {
    const before = await writePlayer(saveId, testPlayer('101', { personality: 'Driven', tagIds: ['a'] }));
    const stored = await updatePlayer(saveId, '101', { status: 'released', tagIds: ['a', 'b'] });

    expect(stored.status).toBe('released');
    expect(stored.tagIds).toEqual(['a', 'b']);
    expect(stored.personality).toBe('Driven');
    expect(stored.attrs).toEqual(before.attrs);
    expect(stored.updatedAt.toMillis()).toBeGreaterThanOrEqual(before.updatedAt.toMillis());
  });

  it('updatePlayer_StoresAndClearsTheColourOverride', async () => {
    await writePlayer(saveId, testPlayer('101'));
    expect((await updatePlayer(saveId, '101', { colourCombo: 'CF/AM' })).colourCombo).toBe('CF/AM');
    expect((await updatePlayer(saveId, '101', { colourCombo: null })).colourCombo).toBeNull();
  });

  it('writePlayer_KeepsTheColourOverride', async () => {
    const stored = await writePlayer(saveId, testPlayer('101', { colourCombo: 'OB/W' }));
    expect(stored.colourCombo).toBe('OB/W');
  });

  it('updatePlayer_StoresAndClearsTheFootLevels', async () => {
    await writePlayer(saveId, testPlayer('101'));
    const set = await updatePlayer(saveId, '101', { leftFoot: 2 });
    expect(set.leftFoot).toBe(2);
    expect(set.rightFoot).toBeUndefined();
    expect((await updatePlayer(saveId, '101', { rightFoot: 6 })).rightFoot).toBe(6);
    const cleared = await updatePlayer(saveId, '101', { leftFoot: null });
    expect(cleared.leftFoot).toBeNull();
    expect(cleared.rightFoot).toBe(6);
  });

  it('updatePlayer_Throws_WhenFootLevelInvalid', async () => {
    await writePlayer(saveId, testPlayer('101'));
    await expect(updatePlayer(saveId, '101', { leftFoot: 7 })).rejects.toThrow();
  });

  it('updatePlayer_Throws_WhenEditInvalid', async () => {
    await writePlayer(saveId, testPlayer('101'));
    await expect(updatePlayer(saveId, '101', { status: 'loaned' as never })).rejects.toThrow(
      'Player 101 was not changed: status loaned is not allowed.',
    );
    expect((await loadPlayers(saveId))[0]?.status).toBe('roster');
  });

  it('updatePlayer_Throws_WhenPlayerNotStored', async () => {
    await expect(updatePlayer(saveId, 'missing', { status: 'released' })).rejects.toThrow();
    expect(await loadPlayers(saveId)).toEqual([]);
  });

  it('deletePlayer_RemovesThePlayerAndTheirHistory', async () => {
    await writePlayer(saveId, testPlayer('101'));
    await writePlayer(saveId, testPlayer('102'));
    const db = firebase().db;
    await setDoc(doc(db, 'saves', saveId, 'attributeHistory', '101'), { byDate: { '2026-08-01': testPlayer('101').attrs } });
    await setDoc(doc(db, 'saves', saveId, 'attributeHistory', '102'), { byDate: { '2026-08-01': testPlayer('102').attrs } });

    await deletePlayer(saveId, '101');

    expect((await loadPlayers(saveId)).map((p) => p.uniqueId)).toEqual(['102']);
    expect((await getDoc(doc(db, 'saves', saveId, 'attributeHistory', '101'))).exists()).toBe(false);
    expect((await getDoc(doc(db, 'saves', saveId, 'attributeHistory', '102'))).exists()).toBe(true);
  });

  function board(name: string, cards: BoardFields['cards']): BoardFields {
    return { name, order: 0, cardView: 'roles', snap: true, cards, headings: [] };
  }

  async function cardsByBoard(id: string) {
    return Object.fromEntries((await loadBoards(id)).map((b) => [b.name, Object.keys(b.cards).sort()]));
  }

  // BUSINESS-RULES section 7 and issue #98: Released and Scouted Cuts take a player off every board.
  it.each(['released', 'scoutedCuts'] as const)('updatePlayer_RemovesTheirCardsFromEveryBoard_WhenStatusBecomes_%s', async (status) => {
    await writePlayer(saveId, testPlayer('101'));
    await createBoard(saveId, board('Depth', { '101': { x: 0, y: 0 }, '102': { x: 220, y: 0 } }));
    await createBoard(saveId, board('Registration', { '101': { x: 0, y: 0 } }));
    await createBoard(saveId, board('Empty', {}));
    const other = (await createSave('Other save')).id;
    await createBoard(other, board('Other', { '101': { x: 0, y: 0 } }));

    const stored = await updatePlayer(saveId, '101', { status });

    expect(stored.status).toBe(status);
    expect(await cardsByBoard(saveId)).toEqual({ Depth: ['102'], Registration: [], Empty: [] });
    // Another save's player 101 is a different player.
    expect(await cardsByBoard(other)).toEqual({ Other: ['101'] });
  });

  it.each([{ status: 'roster' as const }, { status: 'scouted' as const }, { tagIds: ['a'] }])(
    'updatePlayer_KeepsTheirCards_WhenEditIs_%o',
    async (edit) => {
      await writePlayer(saveId, testPlayer('101', { status: 'scouted' }));
      await createBoard(saveId, board('Depth', { '101': { x: 0, y: 0 } }));

      await updatePlayer(saveId, '101', edit);

      expect(await cardsByBoard(saveId)).toEqual({ Depth: ['101'] });
    },
  );

  it('updatePlayer_ChangesNoBoard_WhenThePlayerIsNotStored', async () => {
    await createBoard(saveId, board('Depth', { missing: { x: 0, y: 0 } }));
    await expect(updatePlayer(saveId, 'missing', { status: 'released' })).rejects.toThrow();
    // One batch: the card stays when the status change fails.
    expect(await cardsByBoard(saveId)).toEqual({ Depth: ['missing'] });
  });

  it('deletePlayer_RemovesTheirCardsFromEveryBoard', async () => {
    await writePlayer(saveId, testPlayer('101'));
    await createBoard(saveId, board('Depth', { '101': { x: 0, y: 0 }, '102': { x: 220, y: 0 } }));
    await createBoard(saveId, board('Registration', { '101': { x: 0, y: 0 } }));

    await deletePlayer(saveId, '101');

    expect(await loadPlayers(saveId)).toEqual([]);
    expect(await cardsByBoard(saveId)).toEqual({ Depth: ['102'], Registration: [] });
  });

  it('deletePlayer_Throws_WhenIdUnusable', async () => {
    await expect(deletePlayer(saveId, 'a/b')).rejects.toThrow('That player id cannot be used.');
  });
});
