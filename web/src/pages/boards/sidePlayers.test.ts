import { describe, expect, it } from 'vitest';
import { testPlayer } from '../../data/testing/fixtures';
import type { Player, PlayerInput, PlayerStatus } from '../../data/types';
import { sidePlayers, type SideFilter } from './sidePlayers';

function player(uniqueId: string, overrides: Partial<PlayerInput> = {}): Player {
  return { ...testPlayer(uniqueId, overrides), updatedAt: { toMillis: () => 0 } as Player['updatedAt'] };
}

function filter(overrides: Partial<SideFilter> = {}): SideFilter {
  return { statuses: new Set<PlayerStatus>(['roster', 'scouted']), tagIds: new Set(), search: '', ...overrides };
}

const ids = (list: Player[]) => list.map((p) => p.uniqueId);

describe('sidePlayers', () => {
  it('sidePlayers_OffersRosterAndScoutedOnly', () => {
    const list = [
      player('1', { status: 'roster' }),
      player('2', { status: 'scouted' }),
      player('3', { status: 'released' }),
      player('4', { status: 'scoutedCuts' }),
    ];
    // Even when asked for, Released and Scouted Cuts never appear (BUSINESS-RULES section 7).
    const all = filter({ statuses: new Set<PlayerStatus>(['roster', 'scouted', 'released', 'scoutedCuts']) });
    expect(ids(sidePlayers(list, {}, all))).toEqual(['1', '2']);
    expect(ids(sidePlayers(list, {}, filter({ statuses: new Set<PlayerStatus>(['scouted']) })))).toEqual(['2']);
  });

  it('sidePlayers_LeavesOutPlayersOnTheBoard', () => {
    const list = [player('1'), player('2')];
    expect(ids(sidePlayers(list, { '1': { x: 0, y: 0 } }, filter()))).toEqual(['2']);
  });

  it('sidePlayers_FiltersByAnyChosenTag', () => {
    const list = [player('1', { tagIds: ['a'] }), player('2', { tagIds: ['b'] }), player('3')];
    expect(ids(sidePlayers(list, {}, filter({ tagIds: new Set(['a', 'b']) })))).toEqual(['1', '2']);
  });

  it('sidePlayers_SearchesNamesIgnoringAccents', () => {
    const list = [player('1', { name: 'Martin Ødegaard' }), player('2', { name: 'Ed Leach' })];
    expect(ids(sidePlayers(list, {}, filter({ search: 'odeg' })))).toEqual(['1']);
  });

  it('sidePlayers_SortsByLastName', () => {
    const list = [player('1', { name: 'Ryan Tuck' }), player('2', { name: 'Ed Leach' }), player('3', { name: 'Zed Adams' })];
    expect(ids(sidePlayers(list, {}, filter()))).toEqual(['3', '2', '1']);
  });
});
