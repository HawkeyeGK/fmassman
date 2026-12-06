import { describe, expect, it } from 'vitest';
import { roleFits } from '../../calc/roleFit';
import { attrsOf } from '../../calc/testAttrs';
import { baselineRoles, toCalcRoles } from '../../data/roleConfig';
import { testPlayer } from '../../data/testing/fixtures';
import type { Player, PlayerInput, TagWithId } from '../../data/types';
import { CARD_HEIGHT, CARD_WIDTH, cardContent, derivedChips, footIcon, pairsForPhase, positionCategories, rolePairs, splitPairs, tagChips, type RolePair } from './cardModel';

function player(overrides: Partial<PlayerInput> = {}): Player {
  return { ...testPlayer('1', overrides), updatedAt: { toMillis: () => 0 } as Player['updatedAt'] };
}

function tag(id: string, name: string, order: number, isArchived = false): TagWithId {
  return { id, name, order, isDefault: false, isArchived };
}

const roles = toCalcRoles(baselineRoles());
const CB_IN = 'inpossession-center-back-ball-playing-center-back';
const CB_OUT = 'outpossession-center-back-covering-center-back';
// A defender who is clearly better at passing than at tackling, so the ball-playing role leads.
const defender = (overrides: Partial<PlayerInput> = {}) =>
  player({ bestPos: 'D (C)', positionList: ['D (C)'], positions: 'D (C)', positionGroup: 'Center Back', ...overrides });

describe('cardModel', () => {
  it('cardSize_IsTheFixedSize', () => {
    expect([CARD_WIDTH, CARD_HEIGHT]).toEqual([322, 176]);
  });

  it('footIcon_ColoursAndTitlesEachLevel', () => {
    const fills = [1, 2, 3, 4, 5, 6].map((n) => footIcon('Left', n).fill);
    expect(fills).toEqual(['#ef4444', '#f97316', '#facc15', '#a3e635', '#4ade80', '#16a34a']);
    expect(footIcon('Left', 1).title).toBe('Left foot: Very Weak');
    expect(footIcon('Right', 4).title).toBe('Right foot: Fairly Strong');
    expect(footIcon('Right', 6).title).toBe('Right foot: Very Strong');
  });

  it('footIcon_IsNotSet_WhenMissingOrOutOfRange', () => {
    for (const level of [undefined, null, 0, 7, 2.5, Number.NaN]) {
      expect(footIcon('Right', level)).toEqual({ fill: '#475569', title: 'Right foot: Not set' });
    }
  });

  it('positionCategories_BestPositionFirst_MergingSameCategory', () => {
    const p = player({ bestPos: 'AM (R)', positionList: ['D (L)', 'D (R)', 'M (C)', 'AM (R)', 'AM (L)'] });
    expect(positionCategories(p)).toEqual(['Wing', 'Full Back', 'Central Midfield']);
  });

  it('positionCategories_IgnoresPositionsWithNoCategory', () => {
    expect(positionCategories(player({ bestPos: 'ST (L)', positionList: ['ST (L)', 'DM'] }))).toEqual(['Defensive Midfield']);
    expect(positionCategories(player({ bestPos: 'ST (L)', positionList: ['ST (L)'] }))).toEqual([]);
  });

  it('positionCategories_AGoalkeeperHasOne', () => {
    expect(positionCategories(player({ bestPos: 'GK', positionList: ['GK'], isGoalkeeper: true }))).toEqual(['Goalkeeper']);
  });

  it('rolePairs_BestInAndOutRoleOfEachPosition_WithNoTactic', () => {
    const pairs = rolePairs(player({ bestPos: 'D (C)', positionList: ['D (C)', 'DM'], attrs: attrsOf(12) }), roles);
    expect(pairs.map((p) => p.code)).toEqual(['CB', 'DM']);
    for (const pair of pairs) {
      const best = (c: RolePair['in']) => c?.text;
      expect(best(pair.in)).toMatch(/^\d+\.\d$/);
      expect(best(pair.out)).toMatch(/^\d+\.\d$/);
    }
    const cb = roles.filter((r) => r.category === 'Center Back' && r.phase === 'InPossession').map((r) => r.name);
    expect(cb).toContain(pairs[0]!.in!.roleName);
  });

  it('rolePairs_PicksTheHighestScoringRoleOfTheCategory', () => {
    const p = player({ bestPos: 'D (C)', positionList: ['D (C)'], attrs: attrsOf(8, { Passing: 20, Vision: 20, Technique: 20, Composure: 20 }) });
    const pair = rolePairs(p, roles)[0]!;
    for (const [cell, phase] of [[pair.in, 'InPossession'], [pair.out, 'OutPossession']] as const) {
      const top = roleFits(p.attrs, false, roles, phase).find((f) => f.category === 'Center Back')!;
      expect(cell!.roleName).toBe(top.roleName);
    }
  });

  it('rolePairs_ShowsPlusMinus_WhenTheScoreIsUncertain', () => {
    const p = defender({ attrs: attrsOf(12, { Marking: { lo: 6, hi: 18 }, Tackling: { lo: 6, hi: 18 }, Positioning: { lo: 6, hi: 18 } }) });
    const pair = rolePairs(p, roles)[0]!;
    expect(pair.out!.text).toMatch(/^\d+–\d+$/);
    expect(pair.out!.pm).toMatch(/^±\d+$/);
  });

  it('rolePairs_RestrictedToTheTacticsRoles_WhenGiven', () => {
    const p = defender({ attrs: attrsOf(12) });
    const pair = rolePairs(p, roles, { inRoles: [CB_IN], outRoles: [CB_OUT] })[0]!;
    expect(pair.in!.roleName).toBe('Ball-Playing Center-Back');
    expect(pair.out!.roleName).toBe('Covering Center-Back');
  });

  it('rolePairs_DashWhereTheTacticHasNoRoleForThatCategory', () => {
    const p = player({ bestPos: 'D (C)', positionList: ['D (C)', 'DM'], attrs: attrsOf(12) });
    const pairs = rolePairs(p, roles, { inRoles: [CB_IN], outRoles: [] });
    expect(pairs[0]!.in).not.toBeNull();
    expect(pairs[0]!.out).toBeNull();
    expect(pairs[1]).toMatchObject({ code: 'DM', in: null, out: null });
  });

  it('cardContent_ShowsBothPhases_ByDefault', () => {
    const c = cardContent(defender({ attrs: attrsOf(12) }), [], roles, undefined);
    expect(c.phase).toBe('both');
    expect(c.pairs[0]!.in).not.toBeNull();
    expect(c.pairs[0]!.out).not.toBeNull();
  });

  it('cardContent_EmptiesTheOtherPhase_WhenOnePhaseIsShown', () => {
    const p = defender({ attrs: attrsOf(12) });
    const inOnly = cardContent(p, [], roles, undefined, undefined, 'in');
    expect(inOnly.phase).toBe('in');
    expect(inOnly.pairs[0]!.in).not.toBeNull();
    expect(inOnly.pairs[0]!.out).toBeNull();
    const outOnly = cardContent(p, [], roles, undefined, undefined, 'out');
    expect(outOnly.pairs[0]!.in).toBeNull();
    expect(outOnly.pairs[0]!.out).not.toBeNull();
  });

  it('cardContent_OnePhaseWithATactic_UsesOnlyThatPhasesTacticRoles', () => {
    const p = defender({ attrs: attrsOf(12) });
    const c = cardContent(p, [], roles, undefined, { inRoles: [CB_IN], outRoles: [CB_OUT] }, 'out');
    expect(c.pairs[0]!.out!.roleName).toBe('Covering Center-Back');
    expect(c.pairs[0]!.in).toBeNull();
  });

  it('cardContent_KeepsTheSameChipsAndFacts_InEveryPhase', () => {
    const p = defender({ attrs: attrsOf(12), age: 24 });
    const both = cardContent(p, [], roles, undefined);
    for (const phase of ['in', 'out'] as const) {
      const one = cardContent(p, [], roles, undefined, undefined, phase);
      expect({ ...one, phase: 'both', pairs: [] }).toEqual({ ...both, pairs: [] });
    }
  });

  it('splitPairs_HoverListsOnlyTheShownPhase', () => {
    const many = player({ bestPos: 'D (C)', positionList: ['D (C)', 'D (L)', 'DM', 'M (C)', 'AM (C)', 'ST'], attrs: attrsOf(12) });
    const pairs = rolePairs(many, roles);
    const inOnly = splitPairs(pairsForPhase(pairs, 'in'), 'in').more!;
    expect(inOnly.title).toContain('In ');
    expect(inOnly.title).not.toContain('Out ');
    expect(splitPairs(pairs).more!.title).toContain('Out ');
  });

  it('pairsForPhase_ReturnsThePairsUnchanged_ForBoth', () => {
    const pairs = rolePairs(defender({ attrs: attrsOf(12) }), roles);
    expect(pairsForPhase(pairs, 'both')).toEqual(pairs);
  });

  it('rolePairs_GoalkeeperGetsGoalkeeperRolesOnly', () => {
    const keeper = player({ bestPos: 'GK', positionList: ['GK'], isGoalkeeper: true, attrs: attrsOf(12) });
    const pairs = rolePairs(keeper, roles);
    expect(pairs).toHaveLength(1);
    expect(pairs[0]!.code).toBe('GK');
    expect(pairs[0]!.in).not.toBeNull();
    // A tactic of outfield roles leaves a keeper's pair empty.
    expect(rolePairs(keeper, roles, { inRoles: [CB_IN], outRoles: [CB_OUT] })[0]).toMatchObject({ in: null, out: null });
  });

  it('rolePairs_DashesWhenRolesNotLoaded', () => {
    expect(rolePairs(defender(), null)).toEqual([{ code: 'CB', category: 'Center Back', in: null, out: null }]);
  });

  it('rolePairs_NoPairs_WhenNoPositionHasACategory', () => {
    expect(rolePairs(player({ bestPos: 'ST (L)', positionList: ['ST (L)'] }), roles)).toEqual([]);
  });

  it('splitPairs_ShowsFour_AndListsTheRestInTheMoreHover', () => {
    const many = player({
      bestPos: 'D (C)',
      positionList: ['D (C)', 'D (L)', 'WB (L)', 'DM', 'M (C)', 'AM (C)'],
      attrs: attrsOf(12),
    });
    const { shown, more } = splitPairs(rolePairs(many, roles));
    expect(shown.map((p) => p.code)).toEqual(['CB', 'FB', 'WB', 'DM']);
    expect(more?.count).toBe(2);
    expect(more?.title.split('\n')).toHaveLength(2);
    expect(more?.title).toContain('CM: In ');
    expect(more?.title).toContain('AM: In ');
  });

  it('splitPairs_NoMore_WhenFourOrFewer', () => {
    const four = player({ bestPos: 'D (C)', positionList: ['D (C)', 'D (L)', 'WB (L)', 'DM'], attrs: attrsOf(12) });
    expect(splitPairs(rolePairs(four, roles)).more).toBeNull();
    expect(splitPairs([]).shown).toEqual([]);
  });

  it('derivedChips_NoContract_WhenContractIsNone', () => {
    expect(derivedChips(player({ contractExpires: 'none' }), '2026-08-01')).toEqual([{ text: 'No contract', kind: 'derived' }]);
  });

  it('derivedChips_Expiring_WhenWithinAYearOfTheSavesDate', () => {
    expect(derivedChips(player({ contractExpires: '2027-06-30' }), '2026-08-01')).toEqual([
      { text: 'Expiring', kind: 'derived', title: 'Contract expires within a year' },
    ]);
    expect(derivedChips(player({ contractExpires: '2027-08-02' }), '2026-08-01')).toEqual([]);
  });

  it('derivedChips_UsesThePlayersDate_WhenTheSaveHasNone', () => {
    expect(derivedChips(player({ contractExpires: '2027-06-30', gameDate: '2026-08-01' }), undefined)).toHaveLength(1);
  });

  it('derivedChips_None_WhenNoContractFieldOrAge', () => {
    // Age never gives a chip: the owner chose not to derive U21 (2026-12-04).
    expect(derivedChips(player({ age: 18 }), '2026-08-01')).toEqual([]);
  });

  it('tagChips_InTagOrder_WithoutArchivedOrUnknownTags', () => {
    const tags = [tag('t1', 'First Team', 0), tag('t2', 'Loans', 1, true), tag('t3', 'Sell', 2)];
    expect(tagChips(player({ tagIds: ['t3', 'gone', 't2', 't1'] }), tags)).toEqual([
      { text: 'First Team', kind: 'tag' },
      { text: 'Sell', kind: 'tag' },
    ]);
  });

  it('cardContent_PutsDerivedChipsBeforeTags', () => {
    const content = cardContent(player({ contractExpires: 'none', tagIds: ['t1'] }), [tag('t1', 'Sell', 0)], roles, '2026-08-01');
    expect(content.chips.map((c) => c.text)).toEqual(['No contract', 'Sell']);
  });

  it('cardContent_ShowsAgeExpiryWageAndPlayingTimeWithLoan', () => {
    const content = cardContent(
      player({ age: 24, salary: { lo: 23_500, hi: 23_500 }, contractExpires: '2027-06-30', playingTime: 'Regular Starter', onLoan: true, leftFoot: 3 }),
      [],
      roles,
      '2026-08-01',
    );
    expect(content).toMatchObject({
      age: '24',
      expires: { text: '6/30/2027', warn: true },
      wage: '$23.5K',
      playingTime: { text: 'Regular Starter', loan: true },
      positionsTitle: 'M (R), AM (RL)',
    });
    expect(content.feet.left).toEqual({ fill: '#facc15', title: 'Left foot: Reasonable' });
    expect(content.feet.right.title).toBe('Right foot: Not set');
  });

  it('cardContent_ShowsNA_ForNoContract_AndDashes_WhenUnknown', () => {
    const none = cardContent(player({ contractExpires: 'none', salary: 'none' }), [], roles, '2026-08-01');
    expect([none.expires.text, none.wage, none.age, none.playingTime]).toEqual(['N/A', 'N/A', '–', { text: '–', loan: false }]);
    expect(none.expires.warn).toBe(false);
  });

  it('cardContent_AGoalkeeperWithNoFeet_HasOnePairAndGreyFeet', () => {
    const keeper = player({ bestPos: 'GK', positionList: ['GK'], isGoalkeeper: true, positions: 'GK' });
    const content = cardContent(keeper, [], roles, undefined);
    expect(content.pairs.map((p) => p.code)).toEqual(['GK']);
    expect([content.feet.left.fill, content.feet.right.fill]).toEqual(['#475569', '#475569']);
  });

  it('cardContent_PassesTheTacticToThePairs', () => {
    const content = cardContent(defender({ attrs: attrsOf(12) }), [], roles, undefined, { inRoles: [CB_IN], outRoles: [] });
    expect(content.pairs[0]!.in?.roleName).toBe('Ball-Playing Center-Back');
    expect(content.pairs[0]!.out).toBeNull();
  });
});
