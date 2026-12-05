import { describe, expect, it } from 'vitest';
import { attrsOf } from '../../calc/testAttrs';
import type { ImportPlan, PlannedRow } from '../../data/importPlan';
import { canImport, canPreview, countsLine, dateLooksWrong, importLabel, previewRows, showDate, statusText } from './preview';

function row(uniqueId: string, change: PlannedRow['change'], overrides: Partial<PlannedRow> = {}): PlannedRow {
  return {
    uniqueId,
    name: `Player ${uniqueId}`,
    bestPos: 'D (C)',
    change,
    changed: [],
    statusBefore: null,
    statusAfter: 'roster',
    positionGroup: 'Center Back',
    canChooseGroup: false,
    write: null,
    history: false,
    attrs: attrsOf(10),
    ...overrides,
  };
}

const plan: ImportPlan = {
  kind: 'squad',
  gameDate: '2026-09-01',
  importId: 'i',
  rows: [row('1', 'new'), row('2', 'updated', { changed: ['Age', '3 attributes'] }), row('3', 'unchanged'), row('4', 'older', { changed: ['Tags'] })],
  skipped: [{ row: 7, reason: 'Unique ID is blank' }],
  counts: { added: 1, updated: 1, unchanged: 1, older: 1, skipped: 1 },
};

describe('preview', () => {
  it('previewRows_ListsPlayersThenSkippedRows_ForAll', () => {
    const rows = previewRows(plan, 'all');
    expect(rows.map((r) => r.key)).toEqual(['1', '2', '3', '4', 'row-7']);
    expect(rows[1]?.details).toBe('Age, 3 attributes');
    expect(rows[3]?.details).toBe('Older than the stored data: history and tags only.');
    expect(rows[4]).toMatchObject({ change: 'Skipped', name: 'Row 7', details: 'Unique ID is blank', row: null });
  });

  it('previewRows_KeepsOnlyTheChosenKind', () => {
    expect(previewRows(plan, 'updated').map((r) => r.key)).toEqual(['2']);
    expect(previewRows(plan, 'skipped').map((r) => r.key)).toEqual(['row-7']);
  });

  it('previewRows_ExplainsAnOlderRowWithNoChanges', () => {
    const older = { ...plan, rows: [row('4', 'older')] };
    expect(previewRows(older, 'older')[0]?.details).toBe('Older than the stored data: history only.');
  });

  it('canPreview_IsTrue_WhenAFileAndADateAreChosen', () => {
    expect(canPreview(true, '2026-09-01', false, false)).toBe(true);
  });

  it('canPreview_IsFalse_WithoutAFileOrADateOrWhileSaving', () => {
    expect(canPreview(false, '2026-09-01', false, false)).toBe(false);
    expect(canPreview(true, '', false, false)).toBe(false);
    expect(canPreview(true, '2026-09-01', false, true)).toBe(false);
  });

  it('canPreview_IsFalse_OnceTheChosenFileIsPreviewed', () => {
    expect(canPreview(true, '2026-09-01', true, false)).toBe(false);
  });

  it('canImport_IsTrue_WhenAPreviewWithPlayersIsShown', () => {
    expect(canImport(plan, false)).toBe(true);
  });

  it('canImport_IsFalse_WithoutAPreviewOrPlayersOrWhileSaving', () => {
    expect(canImport(null, false)).toBe(false);
    expect(canImport({ ...plan, rows: [] }, false)).toBe(false);
    expect(canImport(plan, true)).toBe(false);
  });

  it('importLabel_CountsThePlayers_WhenAPreviewIsShown', () => {
    expect(importLabel(plan)).toBe('Import 4 players');
    expect(importLabel({ ...plan, rows: [row('1', 'new')] })).toBe('Import 1 player');
    expect(importLabel(null)).toBe('Import players');
  });

  it('countsLine_ListsEveryCount', () => {
    expect(countsLine(plan.counts)).toBe('1 new · 1 updated · 1 unchanged · 1 older · 1 skipped');
  });

  it('dateLooksWrong_IsTrue_WhenMoreThanAYearFromTheLastImport', () => {
    expect(dateLooksWrong('2062-09-01', '2026-09-01')).toBe(true);
    expect(dateLooksWrong('2025-08-01', '2026-09-01')).toBe(true);
  });

  it('dateLooksWrong_IsTrue_FromOneDayPastAYear', () => {
    expect(dateLooksWrong('2027-09-02', '2026-09-01')).toBe(true);
    expect(dateLooksWrong('2025-08-31', '2026-09-01')).toBe(true);
  });

  it('dateLooksWrong_IsFalse_WithinAYearOrOnTheFirstImport', () => {
    expect(dateLooksWrong('2027-09-01', '2026-09-01')).toBe(false);
    expect(dateLooksWrong('2025-09-01', '2026-09-01')).toBe(false);
    expect(dateLooksWrong('2028-09-01', '2027-09-01')).toBe(false); // 366 days, across 29 Feb
    expect(dateLooksWrong('2026-01-15', '2026-09-01')).toBe(false);
    expect(dateLooksWrong('2062-09-01', undefined)).toBe(false);
  });

  it('showDate_WritesTheDayMonthAndYear', () => {
    expect(showDate('2027-01-15')).toBe('15 Jan 2027');
    expect(showDate('2026-12-31')).toBe('31 Dec 2026');
    // Regression: Chrome's en-GB short month for September is "Sept".
    expect(showDate('2026-09-01')).toBe('1 Sep 2026');
  });

  it('statusText_ShowsAChangeWithAnArrow', () => {
    expect(statusText(row('1', 'updated', { statusBefore: 'released', statusAfter: 'roster' }))).toBe('Released → Roster');
    expect(statusText(row('1', 'unchanged', { statusBefore: 'scoutedCuts', statusAfter: 'scoutedCuts' }))).toBe('Scouted Cuts');
    expect(statusText(row('1', 'new', { statusAfter: 'scouted' }))).toBe('Scouted');
  });
});
