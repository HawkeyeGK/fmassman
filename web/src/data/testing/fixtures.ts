import { attrsOf } from '../../calc/testAttrs';
import type { PlayerInput } from '../types';

/** A valid player for data tests. */
export function testPlayer(uniqueId: string, overrides: Partial<PlayerInput> = {}): PlayerInput {
  return {
    uniqueId,
    name: `Player ${uniqueId}`,
    status: 'roster',
    tagIds: [],
    positions: 'M (R), AM (RL)',
    positionList: ['M (R)', 'AM (R)', 'AM (L)'],
    isGoalkeeper: false,
    bestPos: 'AM (R)',
    positionGroup: 'Winger',
    positionGroupSetByOwner: false,
    gameDate: '2026-08-01',
    source: 'squad',
    attrs: attrsOf(12, { Pace: { lo: 13, hi: 18 } }),
    importId: 'import-1',
    ...overrides,
  };
}
