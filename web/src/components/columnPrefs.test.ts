import { describe, expect, it } from 'vitest';
import { memoryStorage } from '../data/testing/emulator';
import { readHiddenColumns, writeHiddenColumns } from './columnPrefs';

describe('columnPrefs', () => {
  it('readHiddenColumns_ReturnsWhatWasWritten', () => {
    const storage = memoryStorage();
    writeHiddenColumns(storage, 'roster', ['age', 'dna']);
    expect(readHiddenColumns(storage, 'roster', ['name', 'age', 'dna'])).toEqual(['age', 'dna']);
    expect(storage.items.get('fmassman.hiddenColumns.roster')).toBe('["age","dna"]');
  });

  it('readHiddenColumns_DropsColumnsThatNoLongerExist', () => {
    const storage = memoryStorage({ 'fmassman.hiddenColumns.roster': '["age","gone"]' });
    expect(readHiddenColumns(storage, 'roster', ['name', 'age'])).toEqual(['age']);
  });

  it('writeHiddenColumns_DoesNotThrow_WhenStorageRefuses', () => {
    const full = { ...memoryStorage(), setItem: () => { throw new Error('QuotaExceededError'); } };
    expect(() => writeHiddenColumns(full, 'roster', ['age'])).not.toThrow();
  });

  it('readHiddenColumns_IgnoresAnythingUnreadable', () => {
    expect(readHiddenColumns(memoryStorage({ 'fmassman.hiddenColumns.roster': 'not json' }), 'roster', ['age'])).toEqual([]);
    expect(readHiddenColumns(memoryStorage({ 'fmassman.hiddenColumns.roster': '{"age":true}' }), 'roster', ['age'])).toEqual([]);
    expect(readHiddenColumns(memoryStorage(), 'roster', ['age'])).toEqual([]);
  });
});
