import { describe, expect, it } from 'vitest';
import { attrsOf } from '../../calc/testAttrs';
import { baselineRoles } from '../../data/roleConfig';
import { testPlayer } from '../../data/testing/fixtures';
import type { Player, PlayerInput } from '../../data/types';
import { cellText, matrixColumns, matrixRows, startsWithMyRoles } from './matrixModel';

function player(id: string, overrides: Partial<PlayerInput> = {}): Player {
  return { ...testPlayer(id, overrides), updatedAt: { toMillis: () => 0 } as Player['updatedAt'] };
}

const roles = baselineRoles();

const none: ReadonlySet<string> = new Set();

describe('matrixModel', () => {
  it('matrixColumns_ShowsTheOutfieldRolesOfThePhaseInCategoryOrder', () => {
    const cols = matrixColumns(roles, 'InPossession', { category: '', myRoles: false, preferredIds: none });
    expect(cols.length).toBeGreaterThan(0);
    expect(cols.every((c) => c.phase === 'InPossession' && c.category !== 'Goalkeeper')).toBe(true);
    // Center Back roles come before Striker roles, and names are alphabetical within a category.
    const categories = cols.map((c) => c.category);
    expect(categories.indexOf('Center Back')).toBeLessThan(categories.indexOf('Striker'));
    const cbNames = cols.filter((c) => c.category === 'Center Back').map((c) => c.name);
    expect(cbNames).toEqual([...cbNames].sort());
  });

  it('matrixColumns_KeepsOnlyTheChosenCategory', () => {
    const cols = matrixColumns(roles, 'OutPossession', { category: 'Wing', myRoles: false, preferredIds: none });
    expect(cols.length).toBeGreaterThan(0);
    expect(cols.every((c) => c.category === 'Wing' && c.phase === 'OutPossession')).toBe(true);
  });

  it('matrixColumns_KeepsOnlyTheDefaultTacticsRoles_WithMyRolesOn', () => {
    const wingIn = roles.find((r) => r.category === 'Wing' && r.phase === 'InPossession')!;
    const cols = matrixColumns(roles, 'InPossession', { category: '', myRoles: true, preferredIds: new Set([wingIn.id]) });
    expect(cols.map((c) => c.id)).toEqual([wingIn.id]);
  });

  it('matrixColumns_ShowsGoalkeeperRolesOfBothPhases_InGoalkeepersMode', () => {
    const cols = matrixColumns(roles, 'Goalkeepers', { category: 'Wing', myRoles: false, preferredIds: none });
    expect(cols.length).toBeGreaterThan(0);
    expect(cols.every((c) => c.category === 'Goalkeeper')).toBe(true);
    const phases = cols.map((c) => c.phase);
    // In possession first, then out of possession.
    expect(phases.indexOf('OutPossession')).toBeGreaterThan(phases.lastIndexOf('InPossession'));
  });

  it('startsWithMyRoles_IsOn_WhenTheDefaultTacticHasAnyRole', () => {
    expect(startsWithMyRoles(none)).toBe(false);
    expect(startsWithMyRoles(new Set([roles[0]!.id]))).toBe(true);
  });

  it('matrixRows_LeavesOutGoalkeepers_InOutfieldModes', () => {
    const players = [player('1'), player('2', { isGoalkeeper: true, positionGroup: 'Goalkeeper' })];
    const cols = matrixColumns(roles, 'InPossession', { category: '', myRoles: false, preferredIds: none });
    expect(matrixRows(players, cols, roles, 'InPossession', '').map((r) => r.player.uniqueId)).toEqual(['1']);
    const gkCols = matrixColumns(roles, 'Goalkeepers', { category: '', myRoles: false, preferredIds: none });
    expect(matrixRows(players, gkCols, roles, 'Goalkeepers', '').map((r) => r.player.uniqueId)).toEqual(['2']);
  });

  it('matrixRows_KeepsOnlyTheChosenPositionGroup', () => {
    const players = [player('1', { positionGroup: 'Wing' }), player('2', { positionGroup: 'Striker' })];
    const cols = matrixColumns(roles, 'InPossession', { category: '', myRoles: false, preferredIds: none });
    expect(matrixRows(players, cols, roles, 'InPossession', 'Striker').map((r) => r.player.uniqueId)).toEqual(['2']);
  });

  it('matrixRows_IgnoresTheGroupFilter_InGoalkeepersMode', () => {
    // Regression: a group chosen in an outfield mode hid every goalkeeper, with the filter out of sight.
    const players = [player('1', { isGoalkeeper: true, positionGroup: 'Goalkeeper' })];
    const gkCols = matrixColumns(roles, 'Goalkeepers', { category: '', myRoles: false, preferredIds: none });
    expect(matrixRows(players, gkCols, roles, 'Goalkeepers', 'Striker').map((r) => r.player.uniqueId)).toEqual(['1']);
  });

  it('matrixRows_ScoresEveryColumn', () => {
    const cols = matrixColumns(roles, 'InPossession', { category: 'Striker', myRoles: false, preferredIds: none });
    const [row] = matrixRows([player('1', { attrs: attrsOf(10) })], cols, roles, 'InPossession', '');
    expect(cols.every((c) => row!.scores.get(c.id)?.value === 50)).toBe(true);
  });

  it('cellText_ShowsTheRangeForAnUncertainScore', () => {
    expect(cellText({ value: 61.84, low: 61.84, high: 61.84, confidence: 1 })).toBe('61.8');
    expect(cellText({ value: 45.2, low: 36.4, high: 54.1, confidence: 0.5 })).toBe('36–54');
  });

  it('cellText_ShowsTheScore_WhenTheRangeRoundsToOneNumber', () => {
    expect(cellText({ value: 45.0, low: 44.6, high: 45.4, confidence: 0.98 })).toBe('45.0');
  });
});
