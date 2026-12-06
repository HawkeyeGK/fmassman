import { describe, expect, it } from 'vitest';
import { addedTagProblems, chooseColour, chooseFoot, chooseGroup, editProblems, FOOT_LABELS, setTag } from './playerEdits';
import { testPlayer } from './testing/fixtures';

describe('playerEdits', () => {
  it('setTag_AddsATagOnce', () => {
    const player = testPlayer('1', { tagIds: ['a'] });
    expect(setTag(player, 'b', true)).toEqual({ tagIds: ['a', 'b'] });
    expect(setTag(player, 'a', true)).toEqual({ tagIds: ['a'] });
  });

  it('setTag_RemovesATag', () => {
    const player = testPlayer('1', { tagIds: ['a', 'b'] });
    expect(setTag(player, 'a', false)).toEqual({ tagIds: ['b'] });
    expect(setTag(player, 'c', false)).toEqual({ tagIds: ['a', 'b'] });
  });

  it('chooseGroup_MarksTheGroupAsSetByOwner', () => {
    const player = testPlayer('1', { bestPos: 'D (C)', positionGroup: 'Center Back' });
    // Even the group Best Pos gives is marked, so later imports leave it (BUSINESS-RULES section 6).
    expect(chooseGroup(player, 'Center Back')).toEqual({ positionGroup: 'Center Back', positionGroupSetByOwner: true });
    expect(chooseGroup(player, 'Full Back')).toEqual({ positionGroup: 'Full Back', positionGroupSetByOwner: true });
  });

  it('chooseGroup_FollowsBestPosAgain_WhenAutomatic', () => {
    const player = testPlayer('1', { bestPos: 'ST (C)', positionGroup: 'Wing', positionGroupSetByOwner: true });
    expect(chooseGroup(player, null)).toEqual({ positionGroup: 'Striker', positionGroupSetByOwner: false });
  });

  it('chooseGroup_LeavesNoGroup_WhenAutomaticAndBestPosNotInTheList', () => {
    const player = testPlayer('1', { bestPos: 'SW', positionGroup: 'Center Back', positionGroupSetByOwner: true });
    expect(chooseGroup(player, null)).toEqual({ positionGroup: null, positionGroupSetByOwner: false });
  });

  it('editProblems_AcceptsValidEdits', () => {
    expect(editProblems({ status: 'released' })).toEqual([]);
    expect(editProblems({ tagIds: [] })).toEqual([]);
    expect(editProblems({ tagIds: ['abc', 'def'] })).toEqual([]);
    expect(editProblems({ positionGroup: 'Striker', positionGroupSetByOwner: true })).toEqual([]);
    expect(editProblems({ positionGroup: null, positionGroupSetByOwner: false })).toEqual([]);
  });

  it('editProblems_RejectsUnknownStatusGroupAndFields', () => {
    expect(editProblems({ status: 'loaned' as never })).toEqual(['status loaned is not allowed']);
    expect(editProblems({ positionGroup: 'Sweeper', positionGroupSetByOwner: true })).toEqual([
      'position group Sweeper is not one of the ten groups',
    ]);
    expect(editProblems({ name: 'x' } as never)).toEqual(['name cannot be edited here']);
    expect(editProblems({})).toEqual(['nothing to change']);
  });

  it('editProblems_RejectsBadTagIds', () => {
    expect(editProblems({ tagIds: ['a', 'a'] })).toEqual(['tagIds must be distinct tag ids']);
    expect(editProblems({ tagIds: [''] })).toEqual(['tagIds must be distinct tag ids']);
    expect(editProblems({ tagIds: 'a' as never })).toEqual(['tagIds must be distinct tag ids']);
  });

  const saveTags = [
    { id: 'active', name: 'First Team', isDefault: false, isArchived: false, order: 0 },
    { id: 'old', name: 'Old', isDefault: false, isArchived: true, order: 1 },
  ];

  it('addedTagProblems_AcceptsActiveTagsAndRemovals', () => {
    expect(addedTagProblems([], ['active'], saveTags)).toEqual([]);
    expect(addedTagProblems(['active', 'old'], ['active'], saveTags)).toEqual([]);
    expect(addedTagProblems(['old'], [], saveTags)).toEqual([]);
  });

  it('addedTagProblems_KeepsATagAlreadyOnThePlayer_WhenArchivedOrGone', () => {
    // A player keeps an archived tag until the owner removes it (BUSINESS-RULES section 5).
    expect(addedTagProblems(['old', 'gone'], ['old', 'gone', 'active'], saveTags)).toEqual([]);
  });

  it('addedTagProblems_RejectsAddingAnArchivedTag', () => {
    expect(addedTagProblems([], ['old'], saveTags)).toEqual(['tag Old is archived']);
  });

  it('addedTagProblems_RejectsAddingATagNotInTheSave', () => {
    expect(addedTagProblems([], ['nope'], saveTags)).toEqual(['tag nope is not in this save']);
  });

  it('editProblems_RequiresGroupAndItsFlagTogether', () => {
    expect(editProblems({ positionGroup: 'Striker' })).toEqual([
      'positionGroup and positionGroupSetByOwner must change together',
    ]);
  });

  it('chooseColour_SetsOrClearsTheOverride', () => {
    expect(chooseColour('CB/DM')).toEqual({ colourCombo: 'CB/DM' });
    expect(chooseColour(null)).toEqual({ colourCombo: null });
  });

  it('editProblems_AcceptsAColourCodeOrNull', () => {
    expect(editProblems({ colourCombo: 'CF/AM/W' })).toEqual([]);
    expect(editProblems({ colourCombo: null })).toEqual([]);
  });

  it('editProblems_RejectsAColourThatIsNotInThePalette', () => {
    expect(editProblems({ colourCombo: 'GK/CF' })).toEqual(['colour GK/CF is not one of the position colours']);
    expect(editProblems({ colourCombo: 7 as never })).toEqual(['colour 7 is not one of the position colours']);
  });

  it('chooseFoot_SetsOrClearsEachFoot', () => {
    expect(chooseFoot('left', 4)).toEqual({ leftFoot: 4 });
    expect(chooseFoot('right', 1)).toEqual({ rightFoot: 1 });
    expect(chooseFoot('left', null)).toEqual({ leftFoot: null });
  });

  it('footLabels_NameTheSixLevels_VeryWeakFirst', () => {
    expect(FOOT_LABELS).toEqual(['Very Weak', 'Weak', 'Reasonable', 'Fairly Strong', 'Strong', 'Very Strong']);
  });

  it('editProblems_AcceptsFootLevelsOneToSixOrNull', () => {
    for (const level of [1, 2, 3, 4, 5, 6]) expect(editProblems({ leftFoot: level, rightFoot: level })).toEqual([]);
    expect(editProblems({ leftFoot: null })).toEqual([]);
    expect(editProblems({ rightFoot: null })).toEqual([]);
  });

  it('editProblems_RejectsAFootLevelOutsideOneToSix', () => {
    expect(editProblems({ leftFoot: 0 })).toEqual(['leftFoot 0 is not a level from 1 to 6']);
    expect(editProblems({ rightFoot: 7 })).toEqual(['rightFoot 7 is not a level from 1 to 6']);
    expect(editProblems({ leftFoot: 2.5 })).toEqual(['leftFoot 2.5 is not a level from 1 to 6']);
    expect(editProblems({ rightFoot: '3' as never })).toEqual(['rightFoot 3 is not a level from 1 to 6']);
  });
});
