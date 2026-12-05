import { describe, expect, it } from 'vitest';
import { memoryStorage } from '../../data/testing/emulator';
import type { TagWithId } from '../../data/types';
import { forgetSideTags, readSideTags, writeSideTags } from './sideTagMemory';

function tag(id: string, overrides: Partial<TagWithId> = {}): TagWithId {
  return { id, name: id, isDefault: false, isArchived: false, order: 0, ...overrides };
}

const TAGS = [tag('a', { isDefault: true }), tag('b'), tag('old', { isArchived: true })];

describe('sideTagMemory', () => {
  it('readSideTags_StartsOnTheDefaultTags_WhenNothingIsRemembered', () => {
    expect([...readSideTags(memoryStorage(), 'b1', TAGS)]).toEqual(['a']);
  });

  it('writeSideTags_KeepsEachBoardsTags', () => {
    const storage = memoryStorage();
    writeSideTags(storage, 'b1', new Set(['b']));
    expect([...readSideTags(storage, 'b1', TAGS)]).toEqual(['b']);
    expect([...readSideTags(storage, 'b2', TAGS)]).toEqual(['a']);
    expect(storage.items.get('fmassman.boardTags.b1')).toBe('["b"]');
  });

  it('readSideTags_KeepsAnEmptyChoice', () => {
    const storage = memoryStorage();
    writeSideTags(storage, 'b1', new Set());
    expect(readSideTags(storage, 'b1', TAGS).size).toBe(0);
  });

  it('readSideTags_DropsArchivedAndUnknownTags', () => {
    const storage = memoryStorage({ 'fmassman.boardTags.b1': '["b","old","deleted",7]' });
    expect([...readSideTags(storage, 'b1', TAGS)]).toEqual(['b']);
  });

  it('readSideTags_UsesTheDefaultTags_WhenTheStoredValueIsUnreadable', () => {
    for (const raw of ['not json', 'null', '5', '{"a":true}', '"b"']) {
      expect([...readSideTags(memoryStorage({ 'fmassman.boardTags.b1': raw }), 'b1', TAGS)]).toEqual(['a']);
    }
  });

  it('forgetSideTags_RemovesTheEntry', () => {
    const storage = memoryStorage({ 'fmassman.boardTags.b1': '["b"]' });
    forgetSideTags(storage, 'b1');
    expect(storage.items.size).toBe(0);
  });

  it('sideTagMemory_DoesNotThrow_WhenStorageRefuses', () => {
    const refuse = () => {
      throw new Error('SecurityError');
    };
    const broken = { getItem: refuse, setItem: refuse, removeItem: refuse };
    expect([...readSideTags(broken, 'b1', TAGS)]).toEqual(['a']);
    expect(() => writeSideTags(broken, 'b1', new Set(['b']))).not.toThrow();
    expect(() => forgetSideTags(broken, 'b1')).not.toThrow();
  });
});
