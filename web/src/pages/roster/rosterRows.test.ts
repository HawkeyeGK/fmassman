import { describe, expect, it } from 'vitest';
import { attrsOf } from '../../calc/testAttrs';
import { baselineRoles, toCalcRoles } from '../../data/roleConfig';
import { testPlayer } from '../../data/testing/fixtures';
import type { Player, PlayerInput } from '../../data/types';
import { compareNames, expiresSoon, formatMoney, groupCode, moneyText, rosterRow, sortName, usDate, valueSortKey } from './rosterRows';

function player(overrides: Partial<PlayerInput> = {}): Player {
  return { ...testPlayer('1', overrides), updatedAt: { toMillis: () => 0 } as Player['updatedAt'] };
}

const roles = toCalcRoles(baselineRoles());
const NONE: ReadonlySet<string> = new Set();

describe('rosterRows', () => {
  it('formatMoney_UsesKAndMLikeTheGame', () => {
    expect(formatMoney(0)).toBe('$0');
    expect(formatMoney(950)).toBe('$950');
    expect(formatMoney(23_500)).toBe('$23.5K');
    expect(formatMoney(42_000)).toBe('$42K');
    expect(formatMoney(1_200_000)).toBe('$1.2M');
    expect(formatMoney(12_340_000)).toBe('$12.34M');
    expect(formatMoney(223_000_000)).toBe('$223M');
  });

  it('formatMoney_MovesToM_WhenKWouldRoundTo1000', () => {
    expect(formatMoney(999_950)).toBe('$1M');
    expect(formatMoney(999_940)).toBe('$999.9K');
  });

  it('compareNames_SortsAccentedLettersWithTheirBaseLetter', () => {
    const names = ['zinchenko', 'ødegaard', 'odobert', 'çalhanoğlu', 'casemiro', 'álvarez', 'b'].map(sortName);
    expect(names.sort(compareNames)).toEqual(['álvarez', 'b', 'çalhanoğlu', 'casemiro', 'ødegaard', 'odobert', 'zinchenko']);
  });

  it('moneyText_ShowsARangeOrOneAmount', () => {
    expect(moneyText({ lo: 2_500, hi: 26_000 })).toBe('$2.5K–$26K');
    expect(moneyText({ lo: 1_200_000, hi: 1_200_000 })).toBe('$1.2M');
    expect(moneyText('notForSale')).toBe('Not for Sale');
    expect(moneyText('none')).toBe('N/A');
    expect(moneyText(undefined)).toBe('');
  });

  it('valueSortKey_PutsNotForSaleAboveEveryAmount', () => {
    expect(valueSortKey('notForSale')).toBeGreaterThan(valueSortKey({ lo: 1, hi: 900_000_000 }));
    expect(valueSortKey({ lo: 2, hi: 9 })).toBe(9);
    expect(valueSortKey('none')).toBeLessThan(valueSortKey({ lo: 0, hi: 0 }));
    expect(valueSortKey(undefined)).toBeLessThan(valueSortKey('none'));
  });

  it('sortName_PutsTheLastNameFirst', () => {
    expect(sortName('André-Franck Zambo Anguissa')).toBe('zambo anguissa, andré-franck');
    expect(sortName('Alisson')).toBe('alisson');
  });

  it('usDate_WritesMonthDayYear', () => {
    expect(usDate('2029-06-30')).toBe('6/30/2029');
    expect(usDate('2027-01-05')).toBe('1/5/2027');
  });

  it('expiresSoon_IsTrueWithinAYearOfTheDate', () => {
    expect(expiresSoon('2027-06-30', '2026-09-01')).toBe(true);
    expect(expiresSoon('2027-09-01', '2026-09-01')).toBe(true);
    expect(expiresSoon('2027-09-02', '2026-09-01')).toBe(false);
    expect(expiresSoon('2026-06-30', '2026-09-01')).toBe(true); // already expired
    expect(expiresSoon('none', '2026-09-01')).toBe(false);
    expect(expiresSoon(undefined, '2026-09-01')).toBe(false);
  });

  it('groupCode_GivesAShortCodeForEachGroup', () => {
    expect(groupCode('Goalkeeper')).toBe('GK');
    expect(groupCode('Center Back')).toBe('CB');
    expect(groupCode('Wing')).toBe('W');
    expect(groupCode(null)).toBeNull();
    expect(groupCode('Sweeper')).toBeNull();
  });

  it('rosterRow_ScoresTheBestRoleInEachPhase', () => {
    const row = rosterRow(player({ attrs: attrsOf(10) }), roles, NONE, undefined);
    expect(row.bestIn?.score.value).toBe(50);
    expect(row.bestOut?.score.value).toBe(50);
    expect(row.bestIn?.name).not.toBe('');
  });

  it('rosterRow_ScoresAGoalkeeperOnlyAgainstGoalkeeperRoles', () => {
    const keeper = rosterRow(player({ isGoalkeeper: true, attrs: attrsOf(15) }), roles, NONE, undefined);
    const gkRoleNames = new Set(roles.filter((r) => r.category === 'Goalkeeper').map((r) => r.name));
    expect(gkRoleNames.has(keeper.bestIn!.name)).toBe(true);
    expect(gkRoleNames.has(keeper.bestOut!.name)).toBe(true);
  });

  it('rosterRow_PicksTheBestPreferredRole', () => {
    // Pace high, so the best of all roles leans on Pace; a preferred role that ignores it still wins.
    const attrs = attrsOf(8, { Pace: 20, Acceleration: 20, Finishing: 12 });
    const all = rosterRow(player({ attrs }), roles, NONE, undefined);
    const other = roles.find((r) => r.phase === 'InPossession' && r.category !== 'Goalkeeper' && r.name !== all.bestIn!.name)!;
    const row = rosterRow(player({ attrs }), roles, new Set([other.id]), undefined);
    expect(row.bestIn?.name).toBe(other.name);
    // Nothing preferred out of possession, so every role counts there.
    expect(row.bestOut?.name).toBe(all.bestOut?.name);
  });

  it('rosterRow_UsesEveryRoleAndSaysSo_WhenNoPreferredRoleFitsThePlayer', () => {
    const outfieldIds = new Set(roles.filter((r) => r.category !== 'Goalkeeper').map((r) => r.id));
    const keeper = rosterRow(player({ isGoalkeeper: true, attrs: attrsOf(15) }), roles, outfieldIds, undefined);
    const all = rosterRow(player({ isGoalkeeper: true, attrs: attrsOf(15) }), roles, NONE, undefined);
    expect(keeper.bestIn).toEqual(all.bestIn);
    expect(keeper.bestIn?.preferred).toBe(false);
    expect(keeper.bestOut?.preferred).toBe(false);
  });

  it('rosterRow_MarksAPreferredPick_ForAGoalkeeperWithOnePhasePreferred', () => {
    const gkIn = roles.find((r) => r.category === 'Goalkeeper' && r.phase === 'InPossession')!;
    const keeper = rosterRow(player({ isGoalkeeper: true, attrs: attrsOf(15) }), roles, new Set([gkIn.id]), undefined);
    expect(keeper.bestIn).toMatchObject({ name: gkIn.name, preferred: true });
    expect(keeper.bestOut?.preferred).toBe(false);
  });

  it('rosterRow_HasNoBestRole_WhenRolesHaveNotLoaded', () => {
    const row = rosterRow(player(), null, NONE, undefined);
    expect(row.bestIn).toBeNull();
    expect(row.bestOut).toBeNull();
  });

  it('rosterRow_UsesTheSavesLastDateForExpiry_ElseThePlayersDate', () => {
    const p = player({ contractExpires: '2027-06-30', gameDate: '2025-01-01' });
    expect(rosterRow(p, null, NONE, '2026-09-01').expiresSoon).toBe(true);
    expect(rosterRow(p, null, NONE, undefined).expiresSoon).toBe(false);
  });

  it('rosterRow_TotalsTheRightAttributes', () => {
    expect(rosterRow(player({ attrs: attrsOf(10) }), null, NONE, undefined).total.value).toBe(360);
    expect(rosterRow(player({ isGoalkeeper: true, attrs: attrsOf(10) }), null, NONE, undefined).total.value).toBe(350);
  });
});
