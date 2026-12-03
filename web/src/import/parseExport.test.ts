import { describe, expect, it } from 'vitest';
import shortlistCsv from './__fixtures__/shortlist-sample.csv?raw';
import squadCsv from './__fixtures__/squad-sample.csv?raw';
import { MAX_FILE_CHARS, MAX_ROWS, parseExport, withoutBom } from './parseExport';
import type { ImportedPlayer } from './types';

// The fixtures are rows copied unchanged from real FM View Exporter exports (2026-12-02), with
// the byte-order mark the exporter writes.

function parsed(text: string) {
  const result = parseExport(text);
  if (!result.ok) throw new Error(result.error);
  return result;
}

function player(players: readonly ImportedPlayer[], uniqueId: string): ImportedPlayer {
  const found = players.find((p) => p.uniqueId === uniqueId);
  if (!found) throw new Error(`No player ${uniqueId}`);
  return found;
}

const squadLines = withoutBom(squadCsv).split(/\r?\n/);
const squadHeader = squadLines[0]!;
const alissonRow = squadLines.find((l) => l.startsWith('19058734,'))!;

/** A small squad export: the real header and the given rows, with LF line endings. */
function squadFile(...rows: string[]): string {
  return [squadHeader, ...rows].join('\n') + '\n';
}

describe('parseExport', () => {
  it('parseExport_ReadsEverySquadSampleRow', () => {
    const result = parsed(squadCsv);
    expect(result.kind).toBe('squad');
    expect(result.players).toHaveLength(6);
    expect(result.skipped).toEqual([]);
  });

  it('parseExport_ConvertsASquadGoalkeeper', () => {
    const alisson = player(parsed(squadCsv).players, '19058734');
    const { attrs, ...profile } = alisson;
    expect(profile).toEqual({
      uniqueId: '19058734',
      name: 'Alisson',
      dateOfBirth: '1992-10-02',
      heightInches: 75,
      age: 33,
      personality: 'Professional',
      playingTime: 'Important Player',
      onLoan: false,
      salary: { lo: 17_860_000, hi: 17_860_000 },
      contractExpires: 'none',
      transferValue: { lo: 56_000_000, hi: 68_000_000 },
      positions: 'GK',
      positionList: ['GK'],
      isGoalkeeper: true,
      bestPos: 'GK',
      positionGroup: 'Goalkeeper',
    });
    expect(Object.keys(attrs)).toHaveLength(47);
    expect(attrs.AerialReach).toBe(14);
    expect(attrs.RushingOut).toBe(15);
    expect(attrs.Teamwork).toBe(12);
    expect(attrs.Technique).toBe(13);
  });

  it('parseExport_SetsOnLoan_OnlyForOutOnLoan', () => {
    const { players } = parsed(squadCsv);
    expect(player(players, '2000017534')).toMatchObject({ playingTime: 'Out On Loan', onLoan: true });
    // Inf "Loa" is not a loan out (owner decision, 2026-12-02).
    expect(player(players, '2000049216')).toMatchObject({ playingTime: 'Emergency Backup', onLoan: false });
  });

  it('parseExport_ConvertsAnOutfieldSquadPlayer', () => {
    const ramsay = player(parsed(squadCsv).players, '61098180');
    expect(ramsay).toMatchObject({
      positions: 'D/WB (R)',
      positionList: ['D (R)', 'WB (R)'],
      isGoalkeeper: false,
      bestPos: 'D (R)',
      positionGroup: 'Full Back',
      salary: { lo: 876_000, hi: 876_000 },
      contractExpires: '2027-06-30',
      transferValue: { lo: 950_000, hi: 2_500_000 },
    });
  });

  it('parseExport_ReadsEveryShortlistSampleRow', () => {
    const result = parsed(shortlistCsv);
    expect(result.kind).toBe('shortlist');
    expect(result.players).toHaveLength(9);
    expect(result.skipped).toEqual([]);
  });

  it('parseExport_ConvertsAShortlistPlayer', () => {
    const kimmich = player(parsed(shortlistCsv).players, '92039023');
    expect(kimmich).toMatchObject({
      name: 'Joshua Kimmich',
      dateOfBirth: '1995-02-08',
      contractExpires: '2029-06-30',
      transferValue: 'notForSale',
      salary: { lo: 19_240_000, hi: 24_620_000 },
      positionList: ['D (R)', 'WB (R)', 'DM', 'M (C)'],
    });
    // The shortlist view cannot show Personality.
    expect('personality' in kimmich).toBe(false);
  });

  it('parseExport_KeepsTheFullName', () => {
    expect(player(parsed(shortlistCsv).players, '48030711').name).toBe('André-Franck Zambo Anguissa');
  });

  it('parseExport_ReadsNaSalaryAndDashPlayingTime', () => {
    const icardi = player(parsed(shortlistCsv).players, '67046662');
    expect(icardi.contractExpires).toBe('none');
    expect(icardi.salary).toBe('none');
    expect(icardi.transferValue).toEqual({ lo: 0, hi: 0 });
    expect('playingTime' in icardi).toBe(false);
    expect('onLoan' in icardi).toBe(false);
  });

  it('parseExport_ReadsRangedAttributes', () => {
    const simon = player(parsed(shortlistCsv).players, '67200923');
    expect(simon.isGoalkeeper).toBe(true);
    expect(simon.attrs.Aggression).toEqual({ lo: 10, hi: 12 });
    expect(simon.attrs.Reflexes).toBe(16);
  });

  it('parseExport_ReadsLfLineEndingsWithoutBom', () => {
    const result = parsed(squadFile(alissonRow));
    expect(result.players.map((p) => p.uniqueId)).toEqual(['19058734']);
  });

  it('parseExport_ReadsDashAttributeAsUnknown', () => {
    const result = parsed(squadFile(alissonRow.replace(/,13$/, ',-')));
    expect(result.players[0]?.attrs.Technique).toEqual({ lo: 1, hi: 20 });
  });

  it('parseExport_SkipsBadRowAndKeepsTheRest', () => {
    const bad = alissonRow.replace('19058734,', '1,').replace(/,13$/, ',25');
    const result = parsed(squadFile(bad, alissonRow));
    expect(result.players.map((p) => p.uniqueId)).toEqual(['19058734']);
    expect(result.skipped).toEqual([{ row: 2, reason: 'Technique "25" is not a value from 1 to 20, a range or -' }]);
  });

  it('parseExport_SkipsEveryRowOfADuplicatedUniqueId', () => {
    const other = alissonRow.replace('19058734,', '2,');
    const result = parsed(squadFile(alissonRow, other, alissonRow));
    expect(result.players.map((p) => p.uniqueId)).toEqual(['2']);
    expect(result.skipped).toEqual([
      { row: 2, reason: 'Unique ID 19058734 is on more than one row (2, 4)' },
      { row: 4, reason: 'Unique ID 19058734 is on more than one row (2, 4)' },
    ]);
  });

  it('parseExport_ImportsUnknownBestPosWithoutAGroup', () => {
    const result = parsed(squadFile(alissonRow.replace(',GK,GK,', ',GK,ST (L),')));
    expect(result.players[0]).toMatchObject({ bestPos: 'ST (L)', positionGroup: null });
    expect(result.skipped).toEqual([]);
  });

  it('parseExport_SkipsRowWithBlankUniqueIdOrName', () => {
    const noId = alissonRow.replace('19058734,', ',');
    const noName = alissonRow.replace(',Alisson,', ',,');
    const result = parsed(squadFile(noId, noName));
    expect(result.players).toEqual([]);
    expect(result.skipped).toEqual([
      { row: 2, reason: 'Unique ID is blank' },
      { row: 3, reason: 'Player is blank' },
    ]);
  });

  it('parseExport_SkipsRowWithTheWrongNumberOfColumns', () => {
    const result = parsed(squadFile('123,GK'));
    expect(result.skipped).toEqual([{ row: 2, reason: `has 2 columns; the header has ${squadHeader.split(',').length}` }]);
  });

  it('parseExport_ListsEveryBadValueInARow', () => {
    const bad = alissonRow.replace('10/2/1992', '2/30/1992').replace('$56M - $68M', 'lots');
    const result = parsed(squadFile(bad));
    expect(result.skipped).toEqual([
      { row: 2, reason: 'DOB "2/30/1992" is not a month/day/year date; Transfer Value "lots" is not an amount, a range or Not for Sale' },
    ]);
  });

  it('parseExport_SkipsEveryRowOfADuplicatedUniqueId_EvenWhenOneIsInvalid', () => {
    const invalid = alissonRow.replace(/,13$/, ',25');
    const result = parsed(squadFile(alissonRow, invalid));
    expect(result.players).toEqual([]);
    expect(result.skipped.map((s) => s.reason)).toEqual([
      'Unique ID 19058734 is on more than one row (2, 3)',
      'Unique ID 19058734 is on more than one row (2, 3)',
    ]);
  });

  it('parseExport_ListsAtMostFiveRows_ForAManyTimesDuplicatedId', () => {
    const result = parsed(squadFile(...Array<string>(8).fill(alissonRow)));
    expect(result.skipped[0]?.reason).toBe('Unique ID 19058734 is on more than one row (2, 3, 4, 5, 6 and 3 more)');
  });

  it('parseExport_SkipsUniqueIdThatIsNotANumber', () => {
    const rows = ['..', '__x__', 'a/b', '1'.repeat(21)].map((id) => alissonRow.replace('19058734,', `${id},`));
    const result = parsed(squadFile(...rows));
    expect(result.players).toEqual([]);
    expect(result.skipped.map((s) => s.reason)).toEqual([
      'Unique ID ".." is not a number',
      'Unique ID "__x__" is not a number',
      'Unique ID "a/b" is not a number',
      `Unique ID "${'1'.repeat(21)}" is not a number`,
    ]);
  });

  it('parseExport_SkipsOverlongTextAndShortensItInTheReason', () => {
    const longName = 'x'.repeat(101);
    const result = parsed(squadFile(alissonRow.replace(',Alisson,', `,${longName},`)));
    expect(result.skipped).toEqual([{ row: 2, reason: 'Player is longer than 100 characters' }]);
  });

  it('parseExport_SkipsOutOfRangeNumbers', () => {
    const huge = alissonRow.replace('$17.86M p/a', `$${'9'.repeat(400)}M p/a`).replace(',33,', ',400,');
    const result = parsed(squadFile(huge));
    expect(result.skipped).toEqual([
      {
        row: 2,
        reason: `Age "400" is not a whole number from 0 to 99; Salary "$${'9'.repeat(39)}…" is not a yearly amount, a range or N/A`,
      },
    ]);
  });

  it('parseExport_LeavesBlankOptionalCellsOut', () => {
    const blanks = alissonRow.replace(',Professional,', ',,').replace(',Important Player,$17.86M p/a,', ',,,');
    const player = parsed(squadFile(blanks)).players[0]!;
    for (const field of ['personality', 'playingTime', 'onLoan', 'salary'] as const) expect(field in player).toBe(false);
  });

  it('parseExport_Fails_WhenAQuoteIsNeverClosed', () => {
    const result = parseExport(squadFile(alissonRow.replace(',Alisson,', ',"Alisson,'), alissonRow));
    expect(result).toMatchObject({ ok: false });
    expect(!result.ok && result.error).toMatch(/^The file has a quote that is never closed/);
  });

  it('parseExport_DoesNotGuessTheDelimiter', () => {
    const semicolons = squadFile(alissonRow).replaceAll(',', ';');
    expect(parseExport(semicolons)).toMatchObject({ ok: false, error: expect.stringMatching(/^This is not a squad or shortlist export/) });
  });

  it('parseExport_Fails_WhenTheFileIsTooLarge', () => {
    expect(parseExport('x'.repeat(MAX_FILE_CHARS + 1))).toEqual({ ok: false, error: 'The file is too large to be an export (over 5 MB).' });
  });

  it('parseExport_Fails_WhenThereAreTooManyRows', () => {
    const text = squadHeader + '\n' + '1\n'.repeat(MAX_ROWS + 1);
    expect(parseExport(text)).toEqual({ ok: false, error: `The file has more than ${MAX_ROWS} rows, too many for an export.` });
  });

  it('parseExport_ReportsMissingPersonality_InASquad', () => {
    const header = squadHeader.replace(',Personality,', ',');
    expect(parseExport(`${header}\n`)).toEqual({
      ok: false,
      error: 'The file is missing these columns: Personality. Add them to the view in the game and export the file again.',
    });
  });

  it('parseExport_IgnoresPersonality_InAShortlist', () => {
    const lines = withoutBom(shortlistCsv).split(/\r?\n/);
    const text = [`${lines[0]},Personality`, `${lines[1]},Driven`].join('\n');
    expect('personality' in parsed(text).players[0]!).toBe(false);
  });

  it('parseExport_ChecksAgeBounds', () => {
    const ages = ['0', '99', '100', '007'].map((age, i) => alissonRow.replace('19058734,', `${i + 1},`).replace(',33,', `,${age},`));
    const result = parsed(squadFile(...ages));
    expect(result.players.map((p) => p.age)).toEqual([0, 99]);
    expect(result.skipped.map((s) => s.reason)).toEqual([
      'Age "100" is not a whole number from 0 to 99',
      'Age "007" is not a whole number from 0 to 99',
    ]);
  });

  it('parseExport_SkipsAPositionThatIsNotAList', () => {
    const result = parsed(squadFile(alissonRow.replace(',GK,GK,', ',Keeper,GK,')));
    expect(result.skipped).toEqual([{ row: 2, reason: 'Position "Keeper" is not a list of positions' }]);
  });

  it('parseExport_SkipsOverlongPlayingTime', () => {
    const result = parsed(squadFile(alissonRow.replace(',Important Player,', `,${'y'.repeat(101)},`)));
    expect(result.skipped).toEqual([{ row: 2, reason: 'Playing Time is longer than 100 characters' }]);
  });

  it('parseExport_ReadsBlankExpiresAsNone', () => {
    const ramsay = squadLines.find((l) => l.startsWith('61098180,'))!.replace('6/30/2027', '');
    expect(parsed(squadFile(ramsay)).players[0]?.contractExpires).toBe('none');
  });

  it('parseExport_SkipsBlankLinesAndCountsRowsByLine', () => {
    const text = [squadHeader, alissonRow, '', alissonRow.replace('19058734,', '5,').replace(/,13$/, ',25'), ''].join('\r\n');
    expect(parsed(text).skipped).toEqual([{ row: 4, reason: 'Technique "25" is not a value from 1 to 20, a range or -' }]);
  });

  it('parseExport_SaysWhichRowHasTheUnclosedQuote', () => {
    const result = parseExport(squadFile(alissonRow, alissonRow.replace(',Alisson,', ',"Alisson,')));
    expect(!result.ok && result.error).toBe('The file has a quote that is never closed on row 3, so it cannot be read.');
  });

  it('parseExport_AcceptsExactlyTheRowLimit_WithATrailingNewline', () => {
    const text = squadHeader + '\n' + '1\n'.repeat(MAX_ROWS);
    expect(parseExport(text)).toMatchObject({ ok: true });
  });

  it('withoutBom_RemovesOnlyALeadingMark', () => {
    const bom = String.fromCharCode(0xfeff);
    expect(withoutBom(`${bom}a${bom}`)).toBe(`a${bom}`);
    expect(withoutBom('abc')).toBe('abc');
  });

  it('parseExport_Fails_WhenTheFileIsNotAnExport', () => {
    expect(parseExport('a,b,c\n1,2,3\n')).toEqual({
      ok: false,
      error: 'This is not a squad or shortlist export from FM View Exporter: it has neither a Player nor a Name column.',
    });
  });

  it('parseExport_ListsMissingRequiredColumns', () => {
    const header = squadHeader.replace(',Best Pos,', ',').replace(',Pace,', ',');
    const row = alissonRow; // column counts no longer matter: the import stops first
    const result = parseExport(`${header}\n${row}\n`);
    expect(result).toEqual({
      ok: false,
      error: 'The file is missing these columns: Best Pos, Pace. Add them to the view in the game and export the file again.',
    });
  });

  it('parseExport_StopsTheImport_WhenAProfileColumnIsMissing', () => {
    // A shortlist exported before DOB and Expires were added to the view (2026-12-02).
    const header = withoutBom(shortlistCsv).split(/\r?\n/)[0]!.split(',');
    const withoutThem = header.filter((h) => h !== 'DOB' && h !== 'Expires').join(',');
    expect(parseExport(`${withoutThem}\n`)).toEqual({
      ok: false,
      error: 'The file is missing these columns: DOB, Expires. Add them to the view in the game and export the file again.',
    });
  });

  it('parseExport_DoesNotNeedPersonality_InAShortlist', () => {
    expect(parsed(shortlistCsv).kind).toBe('shortlist');
  });

  it('parseExport_Fails_WhenThereAreNoRows', () => {
    expect(parseExport(squadFile())).toEqual({ ok: false, error: 'The file has no players.' });
  });
});
