import { describe, expect, it } from 'vitest';
import { attrsOf } from '../../calc/testAttrs';
import { baselineRoles } from '../../data/roleConfig';
import { testPlayer } from '../../data/testing/fixtures';
import type { Player, PlayerInput, StoredRole } from '../../data/types';
import { averageScore, bestPair, pairRows, roleOptions } from './pairsModel';

function player(id: string, overrides: Partial<PlayerInput> = {}): Player {
  return { ...testPlayer(id, overrides), updatedAt: { toMillis: () => 0 } as Player['updatedAt'] };
}

const roles = baselineRoles();
const gkIn = roles.find((r) => r.category === 'Goalkeeper' && r.phase === 'InPossession')!;
const gkOut = roles.find((r) => r.category === 'Goalkeeper' && r.phase === 'OutPossession')!;
const fieldIn = roles.find((r) => r.category === 'Striker' && r.phase === 'InPossession')!;
const fieldOut = roles.find((r) => r.category === 'Striker' && r.phase === 'OutPossession')!;

const none: ReadonlySet<string> = new Set();

describe('pairsModel', () => {
  it('roleOptions_ListsThePhasesRolesInCategoryOrder', () => {
    const options = roleOptions(roles, 'InPossession', { myRoles: false, preferredIds: none, other: null });
    expect(options.every((r) => r.phase === 'InPossession')).toBe(true);
    expect(options[0]?.category).toBe('Goalkeeper');
  });

  it('roleOptions_ListsPreferredRolesFirst_WithMyRolesOn', () => {
    const options = roleOptions(roles, 'InPossession', { myRoles: true, preferredIds: new Set([fieldIn.id]), other: null });
    expect(options[0]?.id).toBe(fieldIn.id);
    expect(options.length).toBe(roles.filter((r) => r.phase === 'InPossession').length);
  });

  it('roleOptions_KeepsToGoalkeeperRoles_WhenTheOtherRoleIsAGoalkeeperRole', () => {
    expect(roleOptions(roles, 'OutPossession', { myRoles: false, preferredIds: none, other: gkIn }).every((r) => r.category === 'Goalkeeper')).toBe(true);
    expect(roleOptions(roles, 'OutPossession', { myRoles: false, preferredIds: none, other: fieldIn }).some((r) => r.category === 'Goalkeeper')).toBe(false);
  });

  it('averageScore_AveragesValueRangeAndConfidence', () => {
    const avg = averageScore({ value: 60, low: 50, high: 70, confidence: 0.5 }, { value: 70.2, low: 70.2, high: 70.2, confidence: 1 });
    expect(avg.value).toBe(65.1);
    expect(avg.low).toBeCloseTo(60.1);
    expect(avg.high).toBeCloseTo(70.1);
    expect(avg.confidence).toBeCloseTo(0.75);
  });

  it('pairRows_ScoresOutfieldPlayers_ForOutfieldRoles', () => {
    const players = [player('1', { attrs: attrsOf(10) }), player('2', { isGoalkeeper: true })];
    const rows = pairRows(players, fieldIn, fieldOut);
    expect(rows.map((r) => r.player.uniqueId)).toEqual(['1']);
    expect(rows[0]).toMatchObject({ inScore: { value: 50 }, outScore: { value: 50 }, average: { value: 50 } });
  });

  it('pairRows_ScoresOnlyGoalkeepers_ForGoalkeeperRoles', () => {
    const players = [player('1'), player('2', { isGoalkeeper: true })];
    expect(pairRows(players, gkIn, gkOut).map((r) => r.player.uniqueId)).toEqual(['2']);
  });

  it('bestPair_FindsThePairWithTheHighestAverage', () => {
    // A pure finisher: strikers' roles should win.
    const striker = player('1', { attrs: attrsOf(5, { Finishing: 20, OffTheBall: 20, Composure: 20, FirstTouch: 20, Anticipation: 20 }) });
    const best = bestPair([striker], roles, { myRoles: false, preferredIds: none, goalkeepers: false })!;
    const all = pairRows([striker], byId(best.inId, roles), byId(best.outId, roles));
    expect(best.count).toBe(1);
    expect(best.average).toBe(all[0]!.average.value);
    // No other pair does better.
    for (const i of roles.filter((r) => r.phase === 'InPossession' && r.category !== 'Goalkeeper')) {
      for (const o of roles.filter((r) => r.phase === 'OutPossession' && r.category !== 'Goalkeeper')) {
        expect(pairRows([striker], i, o)[0]!.average.value).toBeLessThanOrEqual(best.average);
      }
    }
  });

  it('bestPair_TriesOnlyPreferredRoles_WithMyRolesOn', () => {
    const p = player('1', { attrs: attrsOf(12) });
    const best = bestPair([p], roles, { myRoles: true, preferredIds: new Set([fieldIn.id, fieldOut.id]), goalkeepers: false })!;
    expect([best.inId, best.outId]).toEqual([fieldIn.id, fieldOut.id]);
  });

  it('bestPair_UsesEveryRoleOfAPhase_WhenNoneOfItIsPreferred', () => {
    const p = player('1', { attrs: attrsOf(12) });
    const best = bestPair([p], roles, { myRoles: true, preferredIds: new Set([fieldIn.id]), goalkeepers: false })!;
    expect(best.inId).toBe(fieldIn.id);
    expect(byId(best.outId, roles).phase).toBe('OutPossession');
  });

  it('bestPair_TriesGoalkeeperRolesOnly_ForGoalkeepers', () => {
    const keeper = player('1', { isGoalkeeper: true, attrs: attrsOf(14) });
    const best = bestPair([keeper], roles, { myRoles: false, preferredIds: none, goalkeepers: true })!;
    expect(byId(best.inId, roles).category).toBe('Goalkeeper');
    expect(byId(best.outId, roles).category).toBe('Goalkeeper');
  });

  it('bestPair_AveragesEachPlayersRoundedPairScore', () => {
    // Two players: the pair's average is the mean of each player's one-decimal pair average.
    const a = player('1', { attrs: attrsOf(10) });
    const b = player('2', { attrs: attrsOf(15) });
    const best = bestPair([a, b], roles, { myRoles: true, preferredIds: new Set([fieldIn.id, fieldOut.id]), goalkeepers: false })!;
    const rows = pairRows([a, b], fieldIn, fieldOut);
    expect(rows.map((r) => r.average.value)).toEqual([50, 75]);
    expect(best).toEqual({ inId: fieldIn.id, outId: fieldOut.id, average: 62.5, count: 2 });
  });

  it('bestPair_KeepsTheFirstPairInCategoryOrder_OnATie', () => {
    // Every attribute 10 scores every role 50, so every pair ties and the first is kept.
    const best = bestPair([player('1', { attrs: attrsOf(10) })], roles, { myRoles: false, preferredIds: none, goalkeepers: false })!;
    const firstIn = roleOptions(roles, 'InPossession', { myRoles: false, preferredIds: none, other: fieldIn })[0]!;
    const firstOut = roleOptions(roles, 'OutPossession', { myRoles: false, preferredIds: none, other: fieldIn })[0]!;
    expect([best.inId, best.outId]).toEqual([firstIn.id, firstOut.id]);
  });

  it('bestPair_LeavesOutPlayersOfTheOtherKind', () => {
    // Only the goalkeeper counts when matching goalkeeper roles.
    const pool = [player('1', { isGoalkeeper: true, attrs: attrsOf(14) }), player('2', { attrs: attrsOf(5) })];
    expect(bestPair(pool, roles, { myRoles: false, preferredIds: none, goalkeepers: true })?.count).toBe(1);
    expect(bestPair(pool, roles, { myRoles: false, preferredIds: none, goalkeepers: false })?.count).toBe(1);
  });

  it('bestPair_IsNull_WhenThereAreNoPlayers', () => {
    expect(bestPair([], roles, { myRoles: false, preferredIds: none, goalkeepers: false })).toBeNull();
  });
});

function byId(id: string, list: readonly StoredRole[]): StoredRole {
  return list.find((r) => r.id === id)!;
}
