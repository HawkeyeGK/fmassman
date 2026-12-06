import type { SortingState } from '@tanstack/react-table';
import { describe, expect, it } from 'vitest';
import type { PlayerFilter } from '../../components/playerFilter';
import { baselineRoles } from '../../data/roleConfig';
import { testPlayer } from '../../data/testing/fixtures';
import { PLAYER_STATUSES, type Player, type PlayerInput, type TagWithId } from '../../data/types';
import { rosterColumns } from './rosterColumns';
import { DEFAULT_SORTING } from '../../components/filterMemory';
import { neighbours, rosterOrder } from './rosterOrder';
import { rosterRows } from './rosterRows';

function player(id: string, overrides: Partial<PlayerInput> = {}): Player {
  return { ...testPlayer(id, overrides), updatedAt: { toMillis: () => 0 } as Player['updatedAt'] };
}

function tag(id: string, order: number, overrides: Partial<TagWithId> = {}): TagWithId {
  return { id, name: id, isDefault: false, isArchived: false, order, ...overrides };
}

// In display order; the archived tag is first so it would lead the sort if it counted.
const TAGS = [tag('old', 0, { isArchived: true }), tag('first', 1), tag('second', 2)];

const PLAYERS = [
  player('1', { name: 'Ann Cole', age: 30, tagIds: ['second'] }),
  player('2', { name: 'Bo Ødegaard', age: 20, tagIds: [] }),
  player('3', { name: 'Cy Abbot', age: 25, tagIds: ['second', 'first'] }),
  player('4', { name: 'Di Young', age: 22, status: 'released', tagIds: ['first'] }),
  player('5', { name: 'Ed Zimmer', age: 28, tagIds: ['old', 'gone'] }),
];

const ROWS = rosterRows(PLAYERS, null, new Set(), undefined);

function view(overrides: { filter?: Partial<PlayerFilter>; sorting?: SortingState; search?: string } = {}) {
  return {
    filter: { statuses: new Set(['roster', 'scouted'] as const), tagIds: new Set<string>(), ...overrides.filter },
    sorting: overrides.sorting ?? DEFAULT_SORTING,
    search: overrides.search ?? '',
  };
}

const ALL = { statuses: new Set(PLAYER_STATUSES) };

describe('rosterOrder', () => {
  it('rosterOrder_SortsByLastNameAndAppliesTheFilters', () => {
    expect(rosterOrder(ROWS, TAGS, view())).toEqual(['3', '1', '2', '5']);
    expect(rosterOrder(ROWS, TAGS, view({ filter: { tagIds: new Set(['second']) } }))).toEqual(['3', '1']);
  });

  it('rosterOrder_FollowsTheChosenColumnAndDirection', () => {
    expect(rosterOrder(ROWS, TAGS, view({ sorting: [{ id: 'age', desc: false }] }))).toEqual(['2', '3', '5', '1']);
    expect(rosterOrder(ROWS, TAGS, view({ sorting: [{ id: 'age', desc: true }] }))).toEqual(['1', '5', '3', '2']);
  });

  it('rosterColumns_PutsAthleticismBetweenSpeedAndTotal', () => {
    const ids = rosterColumns(TAGS).map((c) => c.id);
    expect(ids.slice(ids.indexOf('speed'), ids.indexOf('speed') + 3)).toEqual(['speed', 'athleticism', 'total']);
  });

  it('rosterOrder_SortsByAthleticism', () => {
    const strong = player('6', { name: 'Fi Bell' });
    strong.attrs = { ...strong.attrs, Strength: 20, JumpingReach: 20 };
    const weak = player('7', { name: 'Gu Ash' });
    weak.attrs = { ...weak.attrs, Strength: 1, JumpingReach: 1 };
    const rows = rosterRows([weak, PLAYERS[0]!, strong], null, new Set(), undefined);
    const sorting = [{ id: 'athleticism', desc: true }];
    expect(rosterOrder(rows, TAGS, view({ filter: ALL, sorting }))).toEqual(['6', '1', '7']);
  });

  it('rosterOrder_AppliesTheNameSearch', () => {
    expect(rosterOrder(ROWS, TAGS, view({ search: 'ode' }))).toEqual(['2']);
  });

  it('rosterOrder_SortsByTheFirstTagInDisplayOrder_WithUntaggedLast', () => {
    const sorting = [{ id: 'tags', desc: false }];
    // 3 and 4 lead with "first", 1 with "second"; 2 has none and 5 only an archived and an unknown tag.
    expect(rosterOrder(ROWS, TAGS, view({ filter: ALL, sorting }))).toEqual(['3', '4', '1', '2', '5']);
  });

  it('rosterOrder_KeepsUntaggedLast_WhenTheTagSortIsReversed', () => {
    const sorting = [{ id: 'tags', desc: true }];
    expect(rosterOrder(ROWS, TAGS, view({ filter: ALL, sorting }))).toEqual(['1', '3', '4', '2', '5']);
  });

  it('rosterOrder_KeepsTheCurrentPlayerAtTheirSortedPlace_WhenFilteredOut', () => {
    expect(rosterOrder(ROWS, TAGS, view(), '4')).toEqual(['3', '1', '2', '4', '5']);
  });

  it('rosterOrder_KeepsTheCurrentPlayer_WhenTheSearchLeavesThemOut', () => {
    expect(rosterOrder(ROWS, TAGS, view({ search: 'ode' }), '5')).toEqual(['2', '5']);
  });

  it('rosterOrder_SortsByBestRole_WithTheStoredRoles', () => {
    const rows = rosterRows(PLAYERS, baselineRoles(), new Set(), undefined);
    const order = rosterOrder(rows, TAGS, view({ filter: ALL, sorting: [{ id: 'bestIn', desc: true }] }));
    expect(order).toHaveLength(5);
    const scores = order.map((id) => rows.find((r) => r.player.uniqueId === id)!.bestIn!.score.value);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it('neighbours_GivesThePlaceAndTheIdsEitherSide', () => {
    expect(neighbours(['a', 'b', 'c'], 'b')).toEqual({ position: 2, total: 3, previous: 'a', next: 'c' });
  });

  it('neighbours_StopsAtEachEnd', () => {
    expect(neighbours(['a', 'b'], 'a')).toEqual({ position: 1, total: 2, previous: null, next: 'b' });
    expect(neighbours(['a', 'b'], 'b')).toEqual({ position: 2, total: 2, previous: 'a', next: null });
    expect(neighbours(['a'], 'a')).toEqual({ position: 1, total: 1, previous: null, next: null });
  });

  it('neighbours_OffersNeitherSide_WhenTheIdIsNotInTheOrder', () => {
    expect(neighbours(['a', 'b'], 'z')).toEqual({ position: 0, total: 2, previous: null, next: null });
  });
});
