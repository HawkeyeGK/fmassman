import { doc, getDoc } from 'firebase/firestore';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { attrsOf } from '../calc/testAttrs';
import type { ImportedPlayer } from '../import/types';
import { firebase } from './firebase';
import { planImport, type ImportPlan } from './importPlan';
import { batchGroups, newImportId, saveImport } from './imports';
import { loadPlayers, writePlayer } from './players';
import { createSave } from './saves';
import { clearFirestore, signInAs, signOutTestUser } from './testing/emulator';
import { testPlayer } from './testing/fixtures';
import type { AttributeHistory, ImportRecord, Player, Save } from './types';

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

function imported(uniqueId: string, overrides: Partial<ImportedPlayer> = {}): ImportedPlayer {
  return {
    uniqueId,
    name: `Player ${uniqueId}`,
    positions: 'D (C)',
    positionList: ['D (C)'],
    isGoalkeeper: false,
    bestPos: 'D (C)',
    positionGroup: 'Center Back',
    attrs: attrsOf(10),
    ...overrides,
  };
}

function plan(players: ImportedPlayer[], gameDate: string, existing: Player[] = [], importId = newImportId(saveId)): ImportPlan {
  return planImport({
    kind: 'squad',
    players,
    skipped: [{ row: 9, reason: 'Unique ID is blank' }],
    existing: new Map(existing.map((p) => [p.uniqueId, p])),
    gameDate,
    tagIds: [],
    importId,
  });
}

async function history(uniqueId: string): Promise<AttributeHistory['byDate'] | undefined> {
  const snap = await getDoc(doc(firebase().db, 'saves', saveId, 'attributeHistory', uniqueId));
  return (snap.data() as AttributeHistory | undefined)?.byDate;
}

async function save(): Promise<Save> {
  return (await getDoc(doc(firebase().db, 'saves', saveId))).data() as Save;
}

describe('imports', () => {
  it('batchGroups_KeepsAPlayersRecordAndHistoryInOneBatch', () => {
    // Regression: a record in one batch and its history in the next could be split by a failure.
    const rows = plan([imported('1'), imported('2'), imported('3')], '2026-09-01').rows;
    const groups = batchGroups(rows, 5);
    expect(groups.map((g) => g.map((r) => r.uniqueId))).toEqual([['1', '2'], ['3']]);
  });

  it('batchGroups_LeavesOutRowsWithNoWrites_AndFillsToTheLimit', () => {
    const rows = plan([imported('1'), imported('2')], '2026-09-01').rows;
    const none = { ...rows[0]!, write: null, history: false };
    const historyOnly = { ...rows[1]!, write: null };
    expect(batchGroups([none, historyOnly, historyOnly, historyOnly], 2).map((g) => g.length)).toEqual([2, 1]);
  });

  it('newImportId_GivesADifferentIdEachTime', () => {
    expect(newImportId(saveId)).not.toBe(newImportId(saveId));
  });

  it('saveImport_WritesPlayersHistoryRecordAndSave', async () => {
    const p = plan([imported('1'), imported('2')], '2026-09-01');
    await saveImport(saveId, p, 'squad.csv', undefined);

    const players = await loadPlayers(saveId);
    expect(players.map((x) => x.uniqueId).sort()).toEqual(['1', '2']);
    expect(players[0]?.importId).toBe(p.importId);
    expect(typeof players[0]?.updatedAt.toMillis()).toBe('number');
    expect(await history('1')).toEqual({ '2026-09-01': attrsOf(10) });

    const record = (await getDoc(doc(firebase().db, 'saves', saveId, 'imports', p.importId))).data() as ImportRecord;
    expect(record).toMatchObject({
      gameDate: '2026-09-01',
      fileName: 'squad.csv',
      kind: 'squad',
      added: 2,
      updated: 0,
      unchanged: 0,
      older: 0,
      skipped: [{ row: 9, reason: 'Unique ID is blank' }],
    });
    expect(typeof record.at.toMillis()).toBe('number');

    const after = await save();
    expect(after.lastGameDate).toBe('2026-09-01');
    expect(typeof after.lastImportAt?.toMillis()).toBe('number');
    expect(after.name).toBe('Test save');
  });

  it('saveImport_KeepsEachDatesHistory_AndReplacesTheSameDate', async () => {
    await saveImport(saveId, plan([imported('1')], '2026-09-01'), 'a.csv', undefined);
    let players = await loadPlayers(saveId);
    await saveImport(saveId, plan([imported('1', { attrs: attrsOf(11) })], '2026-10-01', players), 'b.csv', '2026-09-01');
    players = await loadPlayers(saveId);
    await saveImport(saveId, plan([imported('1', { attrs: attrsOf(12) })], '2026-10-01', players), 'c.csv', '2026-10-01');

    expect(await history('1')).toEqual({ '2026-09-01': attrsOf(10), '2026-10-01': attrsOf(12) });
    expect((await loadPlayers(saveId))[0]?.attrs).toEqual(attrsOf(12));
  });

  it('saveImport_WritesHistoryOnly_ForAnOlderImport', async () => {
    await saveImport(saveId, plan([imported('1', { attrs: attrsOf(14) })], '2026-10-01'), 'a.csv', undefined);
    const players = await loadPlayers(saveId);
    await saveImport(saveId, plan([imported('1', { attrs: attrsOf(9) })], '2026-08-01', players), 'old.csv', '2026-10-01');

    expect(await history('1')).toEqual({ '2026-08-01': attrsOf(9), '2026-10-01': attrsOf(14) });
    const [player] = await loadPlayers(saveId);
    expect(player?.attrs).toEqual(attrsOf(14));
    expect(player?.gameDate).toBe('2026-10-01');
    // The save's latest in-game date stays the later one.
    expect((await save()).lastGameDate).toBe('2026-10-01');
  });

  it('saveImport_WritesEveryPlayer_WhenTheImportNeedsSeveralBatches', async () => {
    // 300 players are 600 writes, more than one batch of 500.
    const many = Array.from({ length: 300 }, (_, i) => imported(String(i + 1)));
    await saveImport(saveId, plan(many, '2026-09-01'), 'big.csv', undefined);
    expect((await loadPlayers(saveId)).length).toBe(300);
    expect(await history('300')).toEqual({ '2026-09-01': attrsOf(10) });
  });

  it('saveImport_WritesNothing_WhenAPlayerFailsTheCheck', async () => {
    const p = plan([imported('1'), imported('2')], '2026-09-01');
    const bad = { ...p, rows: p.rows.map((r, i) => (i === 1 ? { ...r, write: { ...r.write!, status: 'loaned' as never } } : r)) };
    await expect(saveImport(saveId, bad, 'bad.csv', undefined)).rejects.toThrow('Player 2 was not saved: status loaned is not allowed.');
    expect(await loadPlayers(saveId)).toEqual([]);
    expect((await save()).lastImportAt).toBeUndefined();
  });

  it('saveImport_WritesNothing_WhenHistoryAttributesFailTheCheck', async () => {
    await writePlayer(saveId, testPlayer('1', { gameDate: '2026-10-01' }));
    const players = await loadPlayers(saveId);
    const p = plan([imported('1', { attrs: { ...attrsOf(10), Pace: 0 } })], '2026-08-01', players);
    await expect(saveImport(saveId, p, 'bad.csv', undefined)).rejects.toThrow('Player 1 was not saved: Pace must be a whole number from 1 to 20.');
    expect(await history('1')).toBeUndefined();
  });

  it('saveImport_ShortensALongFileName', async () => {
    const p = plan([imported('1')], '2026-09-01');
    await saveImport(saveId, p, `${'x'.repeat(300)}.csv`, undefined);
    const record = (await getDoc(doc(firebase().db, 'saves', saveId, 'imports', p.importId))).data() as ImportRecord;
    expect(record.fileName.length).toBe(200);
  });
});
