import { describe, expect, it } from 'vitest';
import {
  moveTag,
  newTag,
  normalizeTagName,
  renameTag,
  setArchived,
  setDefault,
  sortTags,
  tagProblems,
} from './tagConfig';
import { TAG_COLORS, type TagWithId } from './types';

function tag(id: string, order: number, overrides: Partial<TagWithId> = {}): TagWithId {
  return { id, name: id, isDefault: false, isArchived: false, order, ...overrides };
}

describe('tagConfig', () => {
  it('normalizeTagName_TrimsAndJoinsSpaces', () => {
    expect(normalizeTagName('  First   Team ')).toBe('First Team');
  });

  it('normalizeTagName_ReturnsNull_WhenBlank', () => {
    expect(normalizeTagName('   ')).toBeNull();
  });

  it('sortTags_SortsByOrderThenName', () => {
    const sorted = sortTags([tag('c', 1), tag('b', 0, { name: 'Zeta' }), tag('a', 0, { name: 'Alpha' })]);
    expect(sorted.map((t) => t.id)).toEqual(['a', 'b', 'c']);
  });

  it('newTag_GoesAfterTheLastTag', () => {
    expect(newTag([tag('a', 0), tag('b', 4)], ' Loans ')).toEqual({
      name: 'Loans',
      isDefault: false,
      isArchived: false,
      order: 5,
    });
  });

  it('newTag_StartsAtZero_WhenNoTags', () => {
    expect(newTag([], 'First').order).toBe(0);
  });

  it('newTag_Throws_WhenNameBlank', () => {
    expect(() => newTag([], '  ')).toThrow('A tag needs a name.');
  });

  it('newTag_Throws_WhenNameTaken_IgnoringCaseAndSpaces', () => {
    expect(() => newTag([tag('a', 0, { name: 'First Team' })], ' first   TEAM ')).toThrow(
      'There is already a tag called First Team.',
    );
  });

  it('renameTag_ReturnsTheTagWithTheNewName', () => {
    const tags = [tag('a', 0, { name: 'Loans' }), tag('b', 1, { name: 'Youth' })];
    expect(renameTag(tags, 'a', ' Loaned  out ')).toEqual({ ...tags[0], name: 'Loaned out' });
  });

  it('renameTag_AllowsChangingOnlyTheCase', () => {
    expect(renameTag([tag('a', 0, { name: 'loans' })], 'a', 'Loans').name).toBe('Loans');
  });

  it('renameTag_Throws_WhenNameTakenOrBlank', () => {
    const tags = [tag('a', 0, { name: 'Loans' }), tag('b', 1, { name: 'Youth' })];
    expect(() => renameTag(tags, 'a', 'YOUTH')).toThrow('There is already a tag called Youth.');
    expect(() => renameTag(tags, 'a', ' ')).toThrow('A tag needs a name.');
    expect(() => renameTag(tags, 'nope', 'X')).toThrow('That tag does not exist.');
  });

  it('setArchived_TurnsDefaultOff', () => {
    expect(setArchived(tag('a', 0, { isDefault: true }), true)).toMatchObject({ isArchived: true, isDefault: false });
  });

  it('setArchived_LeavesDefaultOff_WhenRestored', () => {
    expect(setArchived(tag('a', 0, { isArchived: true }), false)).toMatchObject({ isArchived: false, isDefault: false });
  });

  it('setDefault_Throws_WhenArchived', () => {
    expect(() => setDefault(tag('a', 0, { isArchived: true }), true)).toThrow('An archived tag cannot be a default.');
  });

  it('setDefault_SetsTheTick', () => {
    expect(setDefault(tag('a', 0), true).isDefault).toBe(true);
  });

  it('moveTag_SwapsWithTheTagAbove', () => {
    const changes = moveTag([tag('a', 0), tag('b', 1), tag('c', 2)], 'c', 'up');
    expect(changes).toEqual([
      { id: 'c', order: 1 },
      { id: 'b', order: 2 },
    ]);
  });

  it('moveTag_SwapsWithTheTagBelow', () => {
    const changes = moveTag([tag('a', 0), tag('b', 1)], 'a', 'down');
    expect(changes).toEqual([
      { id: 'b', order: 0 },
      { id: 'a', order: 1 },
    ]);
  });

  it('moveTag_ReturnsNothing_AtTheEnds', () => {
    const tags = [tag('a', 0), tag('b', 1)];
    expect(moveTag(tags, 'a', 'up')).toEqual([]);
    expect(moveTag(tags, 'b', 'down')).toEqual([]);
  });

  it('moveTag_RenumbersTags_WhenOrdersRepeat', () => {
    // Tags written outside the app may share an order; moving one numbers them by position.
    const changes = moveTag([tag('a', 0, { name: 'A' }), tag('b', 0, { name: 'B' }), tag('c', 0, { name: 'C' })], 'c', 'up');
    expect(changes).toEqual([
      { id: 'c', order: 1 },
      { id: 'b', order: 2 },
    ]);
  });

  it('moveTag_Throws_WhenTagUnknown', () => {
    expect(() => moveTag([tag('a', 0)], 'nope', 'up')).toThrow('That tag does not exist.');
  });

  it('tagProblems_ReturnsNothing_ForAValidTag', () => {
    expect(tagProblems({ name: 'First Team', isDefault: true, isArchived: false, order: 0 })).toEqual([]);
  });

  it('tagProblems_AllowsEachPaletteColour', () => {
    expect(TAG_COLORS).toEqual(['teal', 'blue', 'pink', 'orange', 'lime', 'tan', 'white', 'slate']);
    for (const color of TAG_COLORS) {
      expect(tagProblems({ name: 'Loans', isDefault: false, isArchived: false, order: 0, color })).toEqual([]);
    }
  });

  it('tagProblems_RejectsAColourOutsideThePalette', () => {
    for (const color of ['violet', 'Teal', '#14b8a6', '', 3, null]) {
      expect(tagProblems({ name: 'Loans', isDefault: false, isArchived: false, order: 0, color })).toEqual([
        'color must be one of the palette colours',
      ]);
    }
  });

  it('tagProblems_ListsEachProblem', () => {
    expect(tagProblems({ name: ' ', isDefault: true, isArchived: true, order: -1 })).toEqual([
      'name must not be blank',
      'order must be a whole number from 0',
      'an archived tag cannot be a default',
    ]);
  });

  it('tagProblems_RejectsWrongTypes', () => {
    expect(tagProblems({ name: 3, isDefault: 'yes', isArchived: null, order: 1.5 })).toEqual([
      'name must be text',
      'isDefault must be true or false',
      'isArchived must be true or false',
      'order must be a whole number from 0',
    ]);
  });
});
