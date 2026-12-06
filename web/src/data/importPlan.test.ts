import { describe, expect, it } from 'vitest';
import { attrsOf } from '../calc/testAttrs';
import type { ImportedPlayer } from '../import/types';
import { planImport, type PlanInput } from './importPlan';
import { testPlayer } from './testing/fixtures';
import type { Player, PlayerInput } from './types';

// The import plan: what each row of a parsed export does to the save (FM27-DESIGN section 4,
// BUSINESS-RULES sections 2, 5 and 6). Pure, so no emulator is needed.

function imported(uniqueId: string, overrides: Partial<ImportedPlayer> = {}): ImportedPlayer {
  return {
    uniqueId,
    name: `Player ${uniqueId}`,
    positions: 'M (R), AM (RL)',
    positionList: ['M (R)', 'AM (R)', 'AM (L)'],
    isGoalkeeper: false,
    bestPos: 'AM (R)',
    positionGroup: 'Wing',
    attrs: attrsOf(12, { Pace: { lo: 13, hi: 18 } }),
    ...overrides,
  };
}

/** A stored player, as loaded from Firestore, matching imported(uniqueId) on 2026-08-01. */
function stored(uniqueId: string, overrides: Partial<PlayerInput> = {}): Player {
  const fakeTimestamp = { toMillis: () => 0 } as Player['updatedAt'];
  return { ...testPlayer(uniqueId, { positionGroup: 'Wing', ...overrides }), updatedAt: fakeTimestamp };
}

function input(overrides: Partial<PlanInput> = {}): PlanInput {
  return {
    kind: 'squad',
    players: [],
    skipped: [],
    existing: new Map(),
    gameDate: '2026-09-01',
    tagIds: [],
    importId: 'import-2',
    ...overrides,
  };
}

function existing(...players: Player[]): Map<string, Player> {
  return new Map(players.map((p) => [p.uniqueId, p]));
}

describe('importPlan', () => {
  it('planImport_AddsANewSquadPlayerAsRoster', () => {
    const plan = planImport(input({ players: [imported('1')] }));
    const row = plan.rows[0]!;
    expect(row.change).toBe('new');
    expect(row.statusBefore).toBeNull();
    expect(row.statusAfter).toBe('roster');
    expect(row.history).toBe(true);
    expect(row.write).toEqual({
      ...imported('1'),
      status: 'roster',
      tagIds: [],
      positionGroupSetByOwner: false,
      gameDate: '2026-09-01',
      source: 'squad',
      importId: 'import-2',
    });
  });

  it('planImport_AddsANewShortlistPlayerAsScouted', () => {
    const plan = planImport(input({ kind: 'shortlist', players: [imported('1')] }));
    expect(plan.rows[0]?.statusAfter).toBe('scouted');
    expect(plan.rows[0]?.write?.source).toBe('shortlist');
  });

  it('planImport_SetsEverySquadPlayerToRoster', () => {
    const before = existing(stored('1', { status: 'released' }), stored('2', { status: 'scouted' }), stored('3', { status: 'scoutedCuts' }));
    const plan = planImport(input({ players: [imported('1'), imported('2'), imported('3')], existing: before }));
    expect(plan.rows.map((r) => r.statusAfter)).toEqual(['roster', 'roster', 'roster']);
    expect(plan.rows.map((r) => r.changed)).toEqual([['Status'], ['Status'], ['Status']]);
  });

  it('planImport_ShortlistKeepsRosterAndMovesReleasedAndCutsToScouted', () => {
    const before = existing(
      stored('1', { status: 'roster' }),
      stored('2', { status: 'released' }),
      stored('3', { status: 'scoutedCuts' }),
      stored('4', { status: 'scouted' }),
    );
    const players = ['1', '2', '3', '4'].map((id) => imported(id));
    const plan = planImport(input({ kind: 'shortlist', players, existing: before }));
    expect(plan.rows.map((r) => r.statusAfter)).toEqual(['roster', 'scouted', 'scouted', 'scouted']);
  });

  it('planImport_ReplacesProfileAndAttributes_WhenAPlayerChanged', () => {
    const before = existing(stored('1', { age: 20, personality: 'Driven' }));
    const next = imported('1', { age: 21, personality: 'Resolute', attrs: attrsOf(12, { Pace: 15, Flair: 14 }) });
    const row = planImport(input({ players: [next], existing: before })).rows[0]!;
    expect(row.change).toBe('updated');
    expect(row.changed).toEqual(['Age', 'Personality', '2 attributes']);
    expect(row.write).toMatchObject({ age: 21, personality: 'Resolute', gameDate: '2026-09-01', importId: 'import-2' });
    expect(row.write?.attrs.Pace).toBe(15);
    expect(row.history).toBe(true);
  });

  it('planImport_NamesOneChangedAttributeInTheSingular', () => {
    const before = existing(stored('1'));
    const row = planImport(input({ players: [imported('1', { attrs: attrsOf(12, { Pace: 16 }) })], existing: before })).rows[0]!;
    expect(row.changed).toEqual(['1 attribute']);
  });

  it('planImport_KeepsEarlierValues_WhenTheExportLeavesThemBlank', () => {
    const before = existing(
      stored('1', {
        dateOfBirth: '2000-01-02',
        heightInches: 70,
        personality: 'Driven',
        playingTime: 'Out On Loan',
        onLoan: true,
        salary: { lo: 1000, hi: 1000 },
      }),
    );
    // A shortlist cannot carry Personality, and "-" or blank cells leave the other fields out.
    const row = planImport(input({ kind: 'shortlist', players: [imported('1')], existing: before })).rows[0]!;
    expect(row.write).toMatchObject({
      dateOfBirth: '2000-01-02',
      heightInches: 70,
      personality: 'Driven',
      playingTime: 'Out On Loan',
      onLoan: true,
      salary: { lo: 1000, hi: 1000 },
    });
  });

  it('planImport_NeverWritesUndefinedFields', () => {
    const row = planImport(input({ players: [imported('1')] })).rows[0]!;
    expect(Object.values(row.write!).some((v) => v === undefined)).toBe(false);
    expect('personality' in row.write!).toBe(false);
  });

  it('planImport_LeavesNoUpdatedAtInTheWrite', () => {
    const row = planImport(input({ players: [imported('1', { age: 30 })], existing: existing(stored('1')) })).rows[0]!;
    expect(row.write && 'updatedAt' in row.write).toBe(false);
  });

  it('planImport_WritesNothing_WhenUnchangedOnTheSameDate', () => {
    const before = existing(stored('1', { gameDate: '2026-09-01' }));
    const row = planImport(input({ players: [imported('1')], existing: before })).rows[0]!;
    expect(row.change).toBe('unchanged');
    expect(row.changed).toEqual([]);
    expect(row.write).toBeNull();
    expect(row.history).toBe(false);
  });

  it('planImport_MovesTheDateForward_WhenUnchangedOnALaterDate', () => {
    // Without this, an import of a date between the two would count as newer than the player.
    const before = existing(stored('1', { gameDate: '2026-08-01' }));
    const row = planImport(input({ players: [imported('1')], existing: before })).rows[0]!;
    expect(row.change).toBe('unchanged');
    expect(row.write).toMatchObject({ gameDate: '2026-09-01', importId: 'import-2' });
    expect(row.history).toBe(true);
  });

  it('planImport_ComparesMoneyWhateverTheKeyOrder', () => {
    const before = existing(stored('1', { gameDate: '2026-09-01', salary: { hi: 5, lo: 1 } as { lo: number; hi: number } }));
    const row = planImport(input({ players: [imported('1', { salary: { lo: 1, hi: 5 } })], existing: before })).rows[0]!;
    expect(row.change).toBe('unchanged');
  });

  it('planImport_KeepsProfileAndStatus_WhenTheImportIsOlder', () => {
    const before = existing(stored('1', { gameDate: '2026-10-01', status: 'released', age: 22 }));
    const next = imported('1', { age: 21, attrs: attrsOf(11) });
    const row = planImport(input({ players: [next], existing: before })).rows[0]!;
    expect(row.change).toBe('older');
    expect(row.statusAfter).toBe('released');
    expect(row.write).toBeNull();
    expect(row.history).toBe(true);
    expect(row.attrs).toEqual(attrsOf(11));
  });

  it('planImport_AddsTagsButNothingElse_WhenTheImportIsOlder', () => {
    const before = existing(stored('1', { gameDate: '2026-10-01', status: 'released', age: 22, tagIds: ['a'] }));
    const row = planImport(input({ players: [imported('1', { age: 21 })], existing: before, tagIds: ['a', 'b'] })).rows[0]!;
    expect(row.change).toBe('older');
    expect(row.changed).toEqual(['Tags']);
    expect(row.write).toMatchObject({ tagIds: ['a', 'b'], age: 22, status: 'released', gameDate: '2026-10-01', importId: 'import-1' });
  });

  it('planImport_AddsChosenTagsAndKeepsExistingOnes', () => {
    const before = existing(stored('1', { gameDate: '2026-09-01', tagIds: ['a', 'c'] }));
    const row = planImport(input({ players: [imported('1'), imported('2')], existing: before, tagIds: ['b', 'a'] }));
    expect(row.rows[0]?.write?.tagIds).toEqual(['a', 'c', 'b']);
    expect(row.rows[0]?.changed).toEqual(['Tags']);
    expect(row.rows[1]?.write?.tagIds).toEqual(['b', 'a']);
  });

  it('planImport_KeepsTheColourOverride_WhenAPlayerIsUpdated', () => {
    const before = existing(stored('1', { colourCombo: 'CB/DM' }));
    const row = planImport(input({ players: [imported('1', { age: 20 })], existing: before })).rows[0]!;
    expect(row.write).toMatchObject({ colourCombo: 'CB/DM' });
  });

  it('planImport_KeepsTheColourOverride_WhenAPlayerIsOlder', () => {
    const before = existing(stored('1', { gameDate: '2026-09-01', colourCombo: 'W' }));
    const row = planImport(input({ players: [imported('1')], existing: before, tagIds: ['t'] })).rows[0]!;
    expect(row.write).toMatchObject({ colourCombo: 'W' });
  });

  it('planImport_KeepsTheFootLevels_WhenAPlayerIsUpdated', () => {
    const before = existing(stored('1', { leftFoot: 2, rightFoot: 6 }));
    const row = planImport(input({ players: [imported('1', { age: 20 })], existing: before })).rows[0]!;
    expect(row.write).toMatchObject({ leftFoot: 2, rightFoot: 6 });
  });

  it('planImport_KeepsTheFootLevels_WhenAPlayerIsOlder', () => {
    const before = existing(stored('1', { gameDate: '2026-09-01', leftFoot: 3, rightFoot: 5 }));
    const row = planImport(input({ players: [imported('1')], existing: before, tagIds: ['t'] })).rows[0]!;
    expect(row.write).toMatchObject({ leftFoot: 3, rightFoot: 5 });
  });

  it('planImport_KeepsAGroupTheOwnerSet', () => {
    const before = existing(stored('1', { positionGroup: 'Striker', positionGroupSetByOwner: true }));
    const row = planImport(input({ players: [imported('1', { age: 20 })], existing: before })).rows[0]!;
    expect(row.write).toMatchObject({ positionGroup: 'Striker', positionGroupSetByOwner: true });
    expect(row.positionGroup).toBe('Striker');
  });

  it('planImport_FollowsBestPos_WhenTheOwnerNeverSetTheGroup', () => {
    const before = existing(stored('1'));
    const next = imported('1', { bestPos: 'ST (C)', positionGroup: 'Striker' });
    const row = planImport(input({ players: [next], existing: before })).rows[0]!;
    expect(row.changed).toEqual(['Best Pos', 'Group']);
    expect(row.write).toMatchObject({ bestPos: 'ST (C)', positionGroup: 'Striker', positionGroupSetByOwner: false });
  });

  it('planImport_OffersAGroupChoice_WhenBestPosHasNoGroup', () => {
    const row = planImport(input({ players: [imported('1', { bestPos: 'ST (L)', positionGroup: null })] })).rows[0]!;
    expect(row.canChooseGroup).toBe(true);
    expect(row.positionGroup).toBeNull();
    expect(row.write).toMatchObject({ positionGroup: null, positionGroupSetByOwner: false });
  });

  it('planImport_SavesTheChosenGroupAsSetByTheOwner', () => {
    const row = planImport(
      input({ players: [imported('1', { bestPos: 'ST (L)', positionGroup: null })], groupChoices: new Map([['1', 'Striker']]) }),
    ).rows[0]!;
    expect(row.canChooseGroup).toBe(true);
    expect(row.positionGroup).toBe('Striker');
    expect(row.write).toMatchObject({ positionGroup: 'Striker', positionGroupSetByOwner: true });
  });

  it('planImport_TurnsAnUnchangedRowIntoAnUpdate_WhenTheOwnerChoosesAGroup', () => {
    const before = existing(stored('1', { gameDate: '2026-09-01', bestPos: 'ST (L)', positionGroup: null }));
    const next = imported('1', { bestPos: 'ST (L)', positionGroup: null });
    const plain = planImport(input({ players: [next], existing: before })).rows[0]!;
    expect(plain).toMatchObject({ change: 'unchanged', canChooseGroup: true });
    const chosen = planImport(input({ players: [next], existing: before, groupChoices: new Map([['1', 'Striker']]) })).rows[0]!;
    expect(chosen).toMatchObject({ change: 'updated', changed: ['Group'] });
  });

  it('planImport_IgnoresAGroupChoiceThatIsNotAGroup', () => {
    const row = planImport(
      input({ players: [imported('1', { bestPos: 'ST (L)', positionGroup: null })], groupChoices: new Map([['1', 'Sweeper']]) }),
    ).rows[0]!;
    expect(row.write).toMatchObject({ positionGroup: null, positionGroupSetByOwner: false });
  });

  it('planImport_OffersNoGroupChoice_ForAnOlderRowOrAGroupedPlayer', () => {
    const before = existing(stored('1', { gameDate: '2026-10-01', positionGroup: null, bestPos: 'ST (L)' }));
    const plan = planImport(input({ players: [imported('1', { bestPos: 'ST (L)', positionGroup: null }), imported('2')], existing: before }));
    expect(plan.rows.map((r) => r.canChooseGroup)).toEqual([false, false]);
  });

  it('planImport_CountsEachKindOfRow', () => {
    const before = existing(
      stored('2', { age: 20 }),
      stored('3', { gameDate: '2026-09-01' }),
      stored('4', { gameDate: '2026-12-01' }),
    );
    const plan = planImport(
      input({
        players: [imported('1'), imported('2', { age: 21 }), imported('3'), imported('4')],
        skipped: [{ row: 6, reason: 'bad' }],
        existing: before,
      }),
    );
    expect(plan.counts).toEqual({ added: 1, updated: 1, unchanged: 1, older: 1, skipped: 1 });
    expect(plan.skipped).toEqual([{ row: 6, reason: 'bad' }]);
  });

  it('planImport_Throws_WhenTheDateIsNotAnIsoDate', () => {
    expect(() => planImport(input({ gameDate: '9/1/2026' }))).toThrow('The in-game date must be a real date (yyyy-mm-dd).');
    expect(() => planImport(input({ gameDate: '2026-02-30' }))).toThrow('The in-game date must be a real date (yyyy-mm-dd).');
    expect(() => planImport(input({ gameDate: '' }))).toThrow('The in-game date must be a real date (yyyy-mm-dd).');
  });
});
