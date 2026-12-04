import { describe, expect, it } from 'vitest';
import { testPlayer } from '../../data/testing/fixtures';
import type { Player, PlayerInput, TagWithId } from '../../data/types';
import { addError, assignmentRows, canTick, countChange, groupSortKey, startFilter, tagColumns } from './assignmentModel';

function player(id: string, overrides: Partial<PlayerInput> = {}): Player {
  return { ...testPlayer(id, overrides), updatedAt: { toMillis: () => 0 } as Player['updatedAt'] };
}

function tag(id: string, order: number, isArchived = false): TagWithId {
  return { id, name: `Tag ${id}`, isDefault: false, isArchived, order };
}

const tags = [tag('a', 0), tag('old', 1, true), tag('b', 2), tag('gone', 3, true)];

describe('assignmentModel', () => {
  it('tagColumns_KeepsUnarchivedTagsInDisplayOrder_WhenNoPlayerHasAnArchivedTag', () => {
    expect(tagColumns(tags, [player('1', { tagIds: ['a'] })]).map((t) => t.id)).toEqual(['a', 'b']);
  });

  it('tagColumns_AddsAnArchivedTag_WhenAnyPlayerHasIt', () => {
    const players = [player('1'), player('2', { tagIds: ['old'] })];
    expect(tagColumns(tags, players).map((t) => t.id)).toEqual(['a', 'old', 'b']);
  });

  it('tagColumns_IsEmpty_WhenTheSaveHasNoTags', () => {
    expect(tagColumns([], [player('1')])).toEqual([]);
  });

  it('canTick_IsTrue_ForAnUnarchivedTag', () => {
    expect(canTick(tag('a', 0), player('1'))).toBe(true);
  });

  it('canTick_IsTrue_ForAnArchivedTagThePlayerHas', () => {
    expect(canTick(tag('old', 1, true), player('1', { tagIds: ['old'] }))).toBe(true);
  });

  it('canTick_IsFalse_ForAnArchivedTagThePlayerDoesNotHave', () => {
    expect(canTick(tag('old', 1, true), player('1', { tagIds: ['a'] }))).toBe(false);
  });

  it('assignmentRows_SortsByLastName', () => {
    const rows = assignmentRows([
      player('1', { name: 'Bukayo Saka' }),
      player('2', { name: 'Martin Ødegaard' }),
      player('3', { name: 'Declan Rice' }),
    ]);
    expect(rows.map((r) => r.player.name)).toEqual(['Martin Ødegaard', 'Declan Rice', 'Bukayo Saka']);
  });

  it('assignmentRows_MarksBusyPlayers', () => {
    const rows = assignmentRows([player('1'), player('2')], new Map([['2', 1]]));
    expect(rows.map((r) => [r.player.uniqueId, r.busy])).toEqual([
      ['1', false],
      ['2', true],
    ]);
  });

  it('groupSortKey_FollowsCategoryOrder_WithNoGroupLast', () => {
    const keys = [
      groupSortKey(player('1', { positionGroup: 'Striker' })),
      groupSortKey(player('2', { positionGroup: 'Goalkeeper' })),
      groupSortKey(player('3', { positionGroup: null })),
    ];
    expect(keys[1]).toBeLessThan(keys[0]!);
    expect(keys[0]).toBeLessThan(keys[2]!);
  });

  it('countChange_AddsAndRemovesOneSaveForAPlayer', () => {
    const one = countChange(new Map(), 'p', 1);
    const two = countChange(one, 'p', 1);
    expect(two.get('p')).toBe(2);
    expect(countChange(countChange(two, 'p', -1), 'p', -1).has('p')).toBe(false);
  });

  it('startFilter_ChoosesRosterAndScoutedAndNoTags_EvenWithDefaultTags', () => {
    const filter = startFilter();
    expect([...filter.statuses].sort()).toEqual(['roster', 'scouted']);
    expect(filter.tagIds.size).toBe(0);
  });

  it('addError_KeepsEarlierErrors_AndGivesEachANewId', () => {
    const one = addError([], 'A was not saved');
    const two = addError(one, 'B was not saved');
    expect(two.map((e) => e.text)).toEqual(['A was not saved', 'B was not saved']);
    expect(two[0]!.id).not.toBe(two[1]!.id);
    expect(one).toHaveLength(1);
  });

  it('countChange_LeavesTheGivenMapUnchanged', () => {
    const start = new Map([['p', 1]]);
    countChange(start, 'p', 1);
    expect(start.get('p')).toBe(1);
  });
});
