import { describe, expect, it } from 'vitest';
import { DEFAULT_SORTING } from '../../components/filterMemory';
import { memoryStorage } from '../../data/testing/emulator';
import type { TagWithId } from '../../data/types';
import { readRosterSearch, readRosterSettings, writeRosterFilter } from '../roster/rosterMemory';
import {
  matrixSorting,
  matrixViewKey,
  readMatrixSearch,
  readMatrixSettings,
  writeMatrixControls,
  writeMatrixFilter,
  writeMatrixSearch,
  writeMatrixSorting,
} from './matrixMemory';

function tag(id: string, overrides: Partial<TagWithId> = {}): TagWithId {
  return { id, name: id, isDefault: false, isArchived: false, order: 0, ...overrides };
}

const TAGS = [tag('a', { isDefault: true }), tag('b'), tag('old', { isArchived: true })];
const FIRST_VISIT = { mode: 'InPossession', category: '', group: '', myRoles: null };

describe('matrixMemory', () => {
  it('readMatrixSettings_StartsOnTheDefaults_WhenNothingIsRemembered', () => {
    const settings = readMatrixSettings(memoryStorage(), 's1', TAGS);
    expect([...settings.filter.statuses].sort()).toEqual(['roster', 'scouted']);
    expect([...settings.filter.tagIds]).toEqual(['a']);
    expect(settings.controls).toEqual(FIRST_VISIT);
    expect(settings.sorts).toEqual({});
  });

  it('readMatrixSettings_ReturnsTheRememberedFilterAndControls', () => {
    const storage = memoryStorage();
    writeMatrixFilter(storage, 's1', { statuses: new Set(['released']), tagIds: new Set(['b']) });
    writeMatrixControls(storage, 's1', { mode: 'OutPossession', category: 'Wing', group: 'Striker', myRoles: false });
    const settings = readMatrixSettings(storage, 's1', TAGS);
    expect([...settings.filter.statuses]).toEqual(['released']);
    expect([...settings.filter.tagIds]).toEqual(['b']);
    expect(settings.controls).toEqual({ mode: 'OutPossession', category: 'Wing', group: 'Striker', myRoles: false });
  });

  it('readMatrixSettings_KeepsEachSaveApart', () => {
    const storage = memoryStorage();
    writeMatrixControls(storage, 's1', { mode: 'Goalkeepers', category: '', group: '', myRoles: true });
    expect(readMatrixSettings(storage, 's2', TAGS).controls).toEqual(FIRST_VISIT);
  });

  it('writeMatrixFilter_LeavesTheRosterMemoryAlone', () => {
    const storage = memoryStorage();
    writeRosterFilter(storage, 's1', { statuses: new Set(['roster']), tagIds: new Set() });
    writeMatrixFilter(storage, 's1', { statuses: new Set(['released']), tagIds: new Set(['b']) });
    expect([...readRosterSettings(storage, 's1', TAGS, ['name']).filter.statuses]).toEqual(['roster']);
    expect([...readMatrixSettings(storage, 's1', TAGS).filter.statuses]).toEqual(['released']);
  });

  it('readMatrixSettings_DropsArchivedAndUnknownTags', () => {
    const storage = memoryStorage();
    writeMatrixFilter(storage, 's1', { statuses: new Set(['roster']), tagIds: new Set(['b', 'old', 'deleted']) });
    expect([...readMatrixSettings(storage, 's1', TAGS).filter.tagIds]).toEqual(['b']);
  });

  it('readMatrixSettings_IgnoresUnknownControlValues', () => {
    const storage = memoryStorage({
      'fmassman.matrixView.s1': JSON.stringify({
        controls: { mode: 'Attacking', category: 'Goalkeeper', group: 'Sweeper', myRoles: 'yes' },
        sorts: [],
      }),
    });
    const settings = readMatrixSettings(storage, 's1', TAGS);
    expect(settings.controls).toEqual(FIRST_VISIT);
    expect(settings.sorts).toEqual({});
  });

  it('readMatrixSettings_UsesTheDefaults_WhenTheStoredValueIsUnreadable', () => {
    for (const raw of ['not json', 'null', '5', '[]', '{"filter":5,"controls":"x","sorts":null}']) {
      const settings = readMatrixSettings(memoryStorage({ 'fmassman.matrixView.s1': raw }), 's1', TAGS);
      expect([...settings.filter.tagIds]).toEqual(['a']);
      expect(settings.controls).toEqual(FIRST_VISIT);
      expect(settings.sorts).toEqual({});
    }
  });

  it('writeMatrixSorting_KeepsASortForEachView', () => {
    const storage = memoryStorage();
    writeMatrixSorting(storage, 's1', 'one', [{ id: 'r1', desc: true }]);
    writeMatrixSorting(storage, 's1', 'two', [{ id: 'name', desc: true }]);
    const { sorts } = readMatrixSettings(storage, 's1', TAGS);
    expect(matrixSorting(sorts, 'one', ['name', 'r1'])).toEqual([{ id: 'r1', desc: true }]);
    expect(matrixSorting(sorts, 'two', ['name', 'r1'])).toEqual([{ id: 'name', desc: true }]);
    expect(matrixSorting(sorts, 'three', ['name', 'r1'])).toEqual(DEFAULT_SORTING);
  });

  it('matrixSorting_FallsBackToName_WhenTheSortedColumnIsGone', () => {
    expect(matrixSorting({ v: [{ id: 'gone', desc: true }] }, 'v', ['name', 'r1'])).toEqual(DEFAULT_SORTING);
    expect(matrixSorting({ v: 'r1' }, 'v', ['name', 'r1'])).toEqual(DEFAULT_SORTING);
  });

  it('matrixViewKey_TellsViewsWithDifferentColumnsApart', () => {
    const keys = [
      matrixViewKey('InPossession', '', true),
      matrixViewKey('InPossession', '', false),
      matrixViewKey('InPossession', 'Wing', true),
      matrixViewKey('OutPossession', '', true),
      matrixViewKey('Goalkeepers', '', true),
    ];
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('matrixViewKey_IgnoresTheCategory_WhenGoalkeepersAreShown', () => {
    expect(matrixViewKey('Goalkeepers', 'Wing', true)).toBe(matrixViewKey('Goalkeepers', '', true));
  });

  it('matrixMemory_DoesNotThrow_WhenStorageRefuses', () => {
    const refuse = () => {
      throw new Error('SecurityError');
    };
    const broken = { getItem: refuse, setItem: refuse, removeItem: refuse };
    expect(readMatrixSettings(broken, 's1', TAGS).controls).toEqual(FIRST_VISIT);
    expect(() => writeMatrixSorting(broken, 's1', 'v', [{ id: 'name', desc: true }])).not.toThrow();
    expect(() => writeMatrixControls(broken, 's1', { mode: 'Goalkeepers', category: '', group: '', myRoles: null })).not.toThrow();
  });

  it('readMatrixSearch_ReturnsTheMatrixSearchOfThatSaveOnly', () => {
    writeMatrixSearch('matrix-search-1', 'sim');
    expect(readMatrixSearch('matrix-search-1')).toBe('sim');
    expect(readMatrixSearch('matrix-search-2')).toBe('');
    expect(readRosterSearch('matrix-search-1')).toBe('');
  });
});
