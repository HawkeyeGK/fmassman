import { describe, expect, it } from 'vitest';
import { DEFAULT_SORTING, withOfferedTags } from '../../components/filterMemory';
import { memoryStorage } from '../../data/testing/emulator';
import type { TagWithId } from '../../data/types';
import {
  readRosterSearch,
  readRosterSettings,
  writeRosterFilter,
  writeRosterSearch,
  writeRosterSorting,
} from './rosterMemory';

function tag(id: string, overrides: Partial<TagWithId> = {}): TagWithId {
  return { id, name: id, isDefault: false, isArchived: false, order: 0, ...overrides };
}

const TAGS = [tag('a', { isDefault: true }), tag('b'), tag('old', { isArchived: true })];
const COLUMNS = ['name', 'age', 'total'];

describe('rosterMemory', () => {
  it('readRosterSettings_StartsOnTheDefaults_WhenTheSaveWasNeverFiltered', () => {
    const settings = readRosterSettings(memoryStorage(), 's1', TAGS, COLUMNS);
    expect([...settings.filter.statuses].sort()).toEqual(['roster', 'scouted']);
    expect([...settings.filter.tagIds]).toEqual(['a']);
    expect(settings.sorting).toEqual(DEFAULT_SORTING);
  });

  it('readRosterSettings_ReturnsTheRememberedFilterAndSort', () => {
    const storage = memoryStorage();
    writeRosterFilter(storage, 's1', { statuses: new Set(['released']), tagIds: new Set(['b']) });
    writeRosterSorting(storage, 's1', [{ id: 'total', desc: true }]);
    const settings = readRosterSettings(storage, 's1', TAGS, COLUMNS);
    expect([...settings.filter.statuses]).toEqual(['released']);
    expect([...settings.filter.tagIds]).toEqual(['b']);
    expect(settings.sorting).toEqual([{ id: 'total', desc: true }]);
  });

  it('readRosterSettings_KeepsAnEmptyChoice', () => {
    const storage = memoryStorage();
    writeRosterFilter(storage, 's1', { statuses: new Set(), tagIds: new Set() });
    const { filter } = readRosterSettings(storage, 's1', TAGS, COLUMNS);
    expect(filter.statuses.size).toBe(0);
    expect(filter.tagIds.size).toBe(0);
  });

  it('writeRosterSorting_LeavesTheTagFilterOnTheDefaults_WhenTheSaveWasNeverFiltered', () => {
    const storage = memoryStorage();
    writeRosterSorting(storage, 's1', [{ id: 'age', desc: false }]);
    const { filter } = readRosterSettings(storage, 's1', [tag('a'), tag('b', { isDefault: true })], COLUMNS);
    expect([...filter.tagIds]).toEqual(['b']);
  });

  it('readRosterSettings_KeepsEachSaveApart', () => {
    const storage = memoryStorage();
    writeRosterSorting(storage, 's1', [{ id: 'age', desc: true }]);
    expect(readRosterSettings(storage, 's2', TAGS, COLUMNS).sorting).toEqual(DEFAULT_SORTING);
    expect(storage.items.has('fmassman.rosterView.s1')).toBe(true);
  });

  it('readRosterSettings_DropsArchivedAndUnknownTags', () => {
    const storage = memoryStorage();
    writeRosterFilter(storage, 's1', { statuses: new Set(['roster']), tagIds: new Set(['b', 'old', 'deleted']) });
    expect([...readRosterSettings(storage, 's1', TAGS, COLUMNS).filter.tagIds]).toEqual(['b']);
  });

  it('withOfferedTags_DropsATagArchivedSinceItWasChosen', () => {
    const filter = { statuses: new Set(['roster'] as const), tagIds: new Set(['a', 'old']) };
    const pruned = withOfferedTags(filter, TAGS);
    expect([...pruned.tagIds]).toEqual(['a']);
    expect(pruned.statuses).toBe(filter.statuses);
  });

  it('readRosterSettings_DropsUnknownStatusesAndSortColumns', () => {
    const storage = memoryStorage({
      'fmassman.rosterView.s1': JSON.stringify({
        filter: { statuses: ['roster', 'retired', 7], tagIds: [] },
        sorting: [{ id: 'gone', desc: false }, { id: 'age', desc: true }, { id: 'name' }],
      }),
    });
    const settings = readRosterSettings(storage, 's1', TAGS, COLUMNS);
    expect([...settings.filter.statuses]).toEqual(['roster']);
    expect(settings.sorting).toEqual([{ id: 'age', desc: true }]);
  });

  it('readRosterSettings_UsesTheDefaults_WhenTheStoredValueIsUnreadable', () => {
    for (const raw of ['not json', 'null', '5', '[]', '{"filter":{"statuses":"roster"},"sorting":{"id":"age"}}']) {
      const settings = readRosterSettings(memoryStorage({ 'fmassman.rosterView.s1': raw }), 's1', TAGS, COLUMNS);
      expect([...settings.filter.tagIds]).toEqual(['a']);
      expect([...settings.filter.statuses].sort()).toEqual(['roster', 'scouted']);
      expect(settings.sorting).toEqual(DEFAULT_SORTING);
    }
  });

  it('rosterMemory_DoesNotThrow_WhenStorageRefuses', () => {
    const refuse = () => {
      throw new Error('SecurityError');
    };
    const broken = { getItem: refuse, setItem: refuse, removeItem: refuse };
    expect(readRosterSettings(broken, 's1', TAGS, COLUMNS).sorting).toEqual(DEFAULT_SORTING);
    expect(() => writeRosterSorting(broken, 's1', [{ id: 'age', desc: true }])).not.toThrow();
    expect(() => writeRosterFilter(broken, 's1', { statuses: new Set(), tagIds: new Set() })).not.toThrow();
  });

  it('readRosterSearch_ReturnsTheSearchOfThatSaveOnly', () => {
    expect(readRosterSearch('search-1')).toBe('');
    writeRosterSearch('search-1', 'sim');
    expect(readRosterSearch('search-1')).toBe('sim');
    expect(readRosterSearch('search-2')).toBe('');
  });
});
