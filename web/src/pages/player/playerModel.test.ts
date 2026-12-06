import { describe, expect, it } from 'vitest';
import { attrsOf } from '../../calc/testAttrs';
import { heatScale } from '../../calc/heatmap';
import { roleFits } from '../../calc/roleFit';
import { baselineRoles, toCalcRoles } from '../../data/roleConfig';
import { testPlayer } from '../../data/testing/fixtures';
import type { Player, PlayerInput, StoredRole } from '../../data/types';
import { appliedTags, attrDisplay, attrSections, colourScale, filterTags, heightText, roleList, showTagSearch, tagsShown } from './playerModel';

function player(id: string, overrides: Partial<PlayerInput> = {}): Player {
  return { ...testPlayer(id, overrides), updatedAt: { toMillis: () => 0 } as Player['updatedAt'] };
}

function goalkeeper(id: string, overrides: Partial<PlayerInput> = {}): Player {
  return player(id, {
    positions: 'GK',
    positionList: ['GK'],
    isGoalkeeper: true,
    bestPos: 'GK',
    positionGroup: 'Goalkeeper',
    ...overrides,
  });
}

const roles: StoredRole[] = baselineRoles();

describe('playerModel', () => {
  it('attrSections_FollowsTheGameLayout_ForOutfieldPlayers', () => {
    const sections = attrSections(false);
    expect(sections.map((s) => s.title)).toEqual(['Technical', 'Mental', 'Physical']);
    expect(sections.map((s) => s.keys.length)).toEqual([14, 14, 8]);
    // Set pieces sit among the technical attributes, in alphabetical order, as in the game.
    expect(sections[0]!.keys.slice(0, 6)).toEqual(['Corners', 'Crossing', 'Dribbling', 'Finishing', 'FirstTouch', 'FreeKickTaking']);
    expect(sections.flatMap((s) => s.keys)).not.toContain('Handling');
  });

  it('attrSections_FollowsTheGameLayout_ForGoalkeepers', () => {
    const sections = attrSections(true);
    expect(sections.map((s) => s.title)).toEqual(['Goalkeeping', 'Mental', 'Physical']);
    expect(sections.map((s) => s.keys.length)).toEqual([13, 14, 8]);
    expect(sections[0]!.keys).toContain('FirstTouch');
    expect(sections[0]!.keys).toContain('Passing');
    expect(sections.flatMap((s) => s.keys)).not.toContain('Finishing');
    expect(sections[0]!.keys[0]).toBe('AerialReach');
  });

  it('attrDisplay_ShowsExactRangeAndUnknown', () => {
    expect(attrDisplay(15)).toEqual({ text: '15', kind: 'exact' });
    expect(attrDisplay({ lo: 13, hi: 18 })).toEqual({ text: '13–18', kind: 'range' });
    expect(attrDisplay({ lo: 1, hi: 20 })).toEqual({ text: '–', kind: 'unknown' });
  });

  it('tagsShown_OffersUnarchivedTagsAndArchivedOnesThePlayerHas', () => {
    const tag = (id: string, isArchived: boolean, order: number) => ({ id, name: id, isDefault: false, isArchived, order });
    const tags = [tag('first', false, 0), tag('old', true, 1), tag('gone', true, 2), tag('loans', false, 3)];
    const shown = tagsShown(tags, player('1', { tagIds: ['old'] }));
    expect(shown.map((t) => t.id)).toEqual(['first', 'old', 'loans']);
    expect(tagsShown(tags, player('2', { tagIds: [] })).map((t) => t.id)).toEqual(['first', 'loans']);
  });

  it('appliedTags_ListsTheTagsThePlayerHas_InDisplayOrder_ArchivedIncluded', () => {
    const tag = (id: string, isArchived: boolean, order: number) => ({ id, name: id, isDefault: false, isArchived, order });
    const tags = [tag('first', false, 0), tag('old', true, 1), tag('gone', true, 2), tag('loans', false, 3)];
    const have = appliedTags(tags, player('1', { tagIds: ['loans', 'old', 'gone', 'unknown'] }));
    expect(have.map((t) => t.id)).toEqual(['old', 'gone', 'loans']);
    expect(appliedTags(tags, player('2', { tagIds: [] }))).toEqual([]);
  });

  it('filterTags_MatchesAnyPartOfTheName_IgnoringCaseAndSurroundingSpaces', () => {
    const tag = (id: string, name: string) => ({ id, name, isDefault: false, isArchived: false, order: 0 });
    const tags = [tag('a', 'Loan Target'), tag('b', 'Youth'), tag('c', 'Sell')];
    expect(filterTags(tags, '  LOAN ').map((t) => t.id)).toEqual(['a']);
    expect(filterTags(tags, 'l').map((t) => t.id)).toEqual(['a', 'c']);
    expect(filterTags(tags, 'zzz')).toEqual([]);
  });

  it('filterTags_ReturnsEveryTag_WhenTheQueryIsBlank', () => {
    const tag = (id: string) => ({ id, name: id, isDefault: false, isArchived: false, order: 0 });
    const tags = [tag('a'), tag('b')];
    expect(filterTags(tags, '')).toEqual(tags);
    expect(filterTags(tags, '   ')).toEqual(tags);
  });

  it('showTagSearch_IsTrueOnlyForMoreThanEightTags', () => {
    expect(showTagSearch(8)).toBe(false);
    expect(showTagSearch(9)).toBe(true);
    expect(showTagSearch(0)).toBe(false);
  });

  it('heightText_UsesFeetAndInches', () => {
    expect(heightText(76)).toBe('6\'4"');
    expect(heightText(72)).toBe('6\'0"');
    expect(heightText(undefined)).toBe('');
  });

  it('roleList_ListsEveryOutfieldRole_WithoutGoalkeeperRoles', () => {
    const list = roleList(player('1'), roles, 'InPossession');
    const expected = roleFits(player('1').attrs, false, toCalcRoles(roles), 'InPossession');
    expect(list).toHaveLength(expected.length);
    expect(list.some((r) => r.category === 'Goalkeeper')).toBe(false);
    expect(new Set(list.map((r) => r.category)).size).toBe(9);
  });

  it('roleList_ShowsOnlyGoalkeeperRoles_ForGoalkeepers', () => {
    const list = roleList(goalkeeper('1'), roles, 'OutPossession');
    expect(list.map((r) => r.category)).toEqual(['Goalkeeper', 'Goalkeeper', 'Goalkeeper']);
  });

  it('roleList_ScoresEachRoleAndMarksPreferred', () => {
    const p = player('1', { attrs: attrsOf(14, { Pace: 18 }) });
    const marked = roles.map((r) => (r.id === 'inpossession-center-back-ball-playing-center-back' ? { ...r, preferred: true } : r));
    const list = roleList(p, marked, 'InPossession');
    for (const fit of roleFits(p.attrs, false, toCalcRoles(marked), 'InPossession')) {
      expect(list.find((r) => r.id === fit.roleId)?.score).toEqual(fit.score);
    }
    expect(list.filter((r) => r.preferred).map((r) => r.id)).toEqual(['inpossession-center-back-ball-playing-center-back']);
  });

  it('roleList_StartsWithBestScoreFirst_AndBreaksTiesByName', () => {
    const list = roleList(player('1', { attrs: attrsOf(14, { Pace: 18 }) }), roles, 'InPossession');
    for (let i = 1; i < list.length; i++) {
      const [a, b] = [list[i - 1]!, list[i]!];
      expect(a.score.value).toBeGreaterThanOrEqual(b.score.value);
      if (a.score.value === b.score.value) expect(a.name.localeCompare(b.name)).toBeLessThanOrEqual(0);
    }
  });

  it('roleList_SortsByTheCalculatedScore_WhenAttributesAreUnknown', () => {
    const unknown = { lo: 1, hi: 20 } as const;
    const list = roleList(player('1', { attrs: attrsOf(unknown) }), roles, 'InPossession');
    expect(list.some((r) => r.score.high > r.score.low)).toBe(true);
    for (let i = 1; i < list.length; i++) expect(list[i - 1]!.score.value).toBeGreaterThanOrEqual(list[i]!.score.value);
  });

  it('colourScale_UsesRosterPlayersOfTheSameKind', () => {
    const viewed = player('9', { status: 'scouted', attrs: attrsOf(20) });
    const squad = [
      player('1', { attrs: attrsOf(8) }),
      player('2', { attrs: attrsOf(12) }),
      player('3', { status: 'scouted', attrs: attrsOf(4) }),
      goalkeeper('4', { attrs: attrsOf(1) }),
      viewed,
    ];
    const calc = toCalcRoles(roles);
    const expected = heatScale(
      [squad[0]!, squad[1]!].flatMap((p) => roleFits(p.attrs, false, calc, 'InPossession').map((f) => f.score.value)),
    );
    expect(colourScale(squad, viewed, roles, 'InPossession')).toEqual(expected);
  });

  it('colourScale_UsesTheViewedPlayer_WhenNoRosterPlayerIsOfTheSameKind', () => {
    const viewed = goalkeeper('9', { status: 'scouted', attrs: attrsOf(15) });
    const squad = [player('1', { attrs: attrsOf(8) }), viewed];
    const expected = heatScale(
      roleFits(viewed.attrs, true, toCalcRoles(roles), 'OutPossession').map((f) => f.score.value),
    );
    expect(colourScale(squad, viewed, roles, 'OutPossession')).toEqual(expected);
  });
});
