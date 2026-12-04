import { describe, expect, it } from 'vitest';
import { attrsOf } from '../../calc/testAttrs';
import { heatScale } from '../../calc/heatmap';
import { roleFits } from '../../calc/roleFit';
import { baselineRoles, toCalcRoles } from '../../data/roleConfig';
import { testPlayer } from '../../data/testing/fixtures';
import type { Player, PlayerInput, StoredRole } from '../../data/types';
import { attrDisplay, attrSections, colourScale, gridRows, heightText, tagsShown } from './playerModel';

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

  it('heightText_UsesFeetAndInches', () => {
    expect(heightText(76)).toBe('6\'4"');
    expect(heightText(72)).toBe('6\'0"');
    expect(heightText(undefined)).toBe('');
  });

  it('gridRows_ListsOutfieldCategoriesInOrder_WithoutGoalkeeper', () => {
    const rows = gridRows(player('1'), roles, 'InPossession');
    expect(rows.map((r) => r.category)).toEqual([
      'Center Back', 'Full Back', 'Wing Back', 'Defensive Midfield', 'Central Midfield',
      'Attacking Midfield', 'Outside Midfield', 'Wing', 'Striker',
    ]);
    const cb = rows[0]!.cells.map((c) => c.name);
    expect(cb).toEqual([...cb].sort((a, b) => a.localeCompare(b)));
  });

  it('gridRows_ShowsOnlyGoalkeeperRoles_ForGoalkeepers', () => {
    const rows = gridRows(goalkeeper('1'), roles, 'OutPossession');
    expect(rows.map((r) => r.category)).toEqual(['Goalkeeper']);
    expect(rows[0]!.cells).toHaveLength(3);
  });

  it('gridRows_ScoresEachRoleAndMarksPreferred', () => {
    const p = player('1', { attrs: attrsOf(14, { Pace: 18 }) });
    const marked = roles.map((r) => (r.id === 'inpossession-center-back-ball-playing-center-back' ? { ...r, preferred: true } : r));
    const cells = gridRows(p, marked, 'InPossession').flatMap((r) => r.cells);
    const expected = roleFits(p.attrs, false, toCalcRoles(marked), 'InPossession');
    expect(cells).toHaveLength(expected.length);
    for (const fit of expected) expect(cells.find((c) => c.id === fit.roleId)?.score).toEqual(fit.score);
    expect(cells.filter((c) => c.preferred).map((c) => c.id)).toEqual(['inpossession-center-back-ball-playing-center-back']);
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
