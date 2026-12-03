import { describe, expect, it } from 'vitest';
import { testPlayer } from '../data/testing/fixtures';
import type { TagWithId } from '../data/types';
import { filterPlayers, initialFilter, offeredTags } from './playerFilter';

function tag(id: string, overrides: Partial<TagWithId> = {}): TagWithId {
  return { id, name: id, isDefault: false, isArchived: false, order: 0, ...overrides };
}

const players = [
  testPlayer('1', { status: 'roster', tagIds: ['a'] }),
  testPlayer('2', { status: 'scouted', tagIds: [] }),
  testPlayer('3', { status: 'released', tagIds: ['b'] }),
  testPlayer('4', { status: 'scoutedCuts', tagIds: ['a', 'b'] }),
];

describe('playerFilter', () => {
  it('initialFilter_StartsOnRosterAndScoutedAndTheDefaultTags', () => {
    const filter = initialFilter([tag('a', { isDefault: true }), tag('b')]);
    expect([...filter.statuses].sort()).toEqual(['roster', 'scouted']);
    expect([...filter.tagIds]).toEqual(['a']);
  });

  it('initialFilter_StartsOnNoTags_WhenNoneIsADefault', () => {
    expect(initialFilter([tag('a'), tag('b')]).tagIds.size).toBe(0);
  });

  it('filterPlayers_KeepsOnlyTheChosenStatuses', () => {
    const shown = filterPlayers(players, { statuses: new Set(['roster', 'scouted']), tagIds: new Set() });
    expect(shown.map((p) => p.uniqueId)).toEqual(['1', '2']);
  });

  it('filterPlayers_ShowsAnyTag_WhenNoTagIsChosen', () => {
    const all = new Set(['roster', 'scouted', 'released', 'scoutedCuts'] as const);
    expect(filterPlayers(players, { statuses: all, tagIds: new Set() }).length).toBe(4);
  });

  it('filterPlayers_KeepsPlayersWithAnyChosenTag', () => {
    const all = new Set(['roster', 'scouted', 'released', 'scoutedCuts'] as const);
    expect(filterPlayers(players, { statuses: all, tagIds: new Set(['b']) }).map((p) => p.uniqueId)).toEqual(['3', '4']);
    expect(filterPlayers(players, { statuses: all, tagIds: new Set(['a', 'b']) }).map((p) => p.uniqueId)).toEqual(['1', '3', '4']);
  });

  it('offeredTags_LeavesOutArchivedTags', () => {
    expect(offeredTags([tag('a'), tag('b', { isArchived: true })]).map((t) => t.id)).toEqual(['a']);
  });
});
