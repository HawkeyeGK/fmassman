import { describe, expect, it } from 'vitest';
import { attrsOf } from '../calc/testAttrs';
import { attrProblem, playerProblems } from './validate';

describe('attrProblem', () => {
  it('attrProblem_AcceptsWholeNumbersFrom1To20', () => {
    for (const v of [1, 12, 20]) expect(attrProblem(v)).toBeNull();
  });

  it('attrProblem_AcceptsRangesWithin1To20', () => {
    for (const v of [{ lo: 1, hi: 20 }, { lo: 13, hi: 18 }, { lo: 7, hi: 7 }]) expect(attrProblem(v)).toBeNull();
  });

  it('attrProblem_RefusesNumbersOutsideRangeOrNotWhole', () => {
    for (const v of [0, 21, -3, 12.5, Number.NaN]) expect(attrProblem(v)).toBe('must be a whole number from 1 to 20');
  });

  it('attrProblem_RefusesBadRanges', () => {
    expect(attrProblem({ lo: 0, hi: 10 })).toBe('a range must use whole numbers from 1 to 20');
    expect(attrProblem({ lo: 5, hi: 21 })).toBe('a range must use whole numbers from 1 to 20');
    expect(attrProblem({ lo: 1.5, hi: 3 })).toBe('a range must use whole numbers from 1 to 20');
    expect(attrProblem({ lo: '1', hi: 3 })).toBe('a range must use whole numbers from 1 to 20');
    expect(attrProblem({ lo: 15, hi: 10 })).toBe('a range must have lo no greater than hi');
    expect(attrProblem({ lo: 3 })).toBe('a range must have only lo and hi');
    expect(attrProblem({ lo: 3, hi: 5, extra: 1 })).toBe('a range must have only lo and hi');
  });

  it('attrProblem_RefusesOtherTypes', () => {
    for (const v of ['12', null, undefined, true, [12]]) expect(attrProblem(v)).toBe('must be a number or a range');
  });
});

describe('playerProblems', () => {
  it('playerProblems_IsEmpty_ForValidPlayer', () => {
    expect(playerProblems({ uniqueId: '101', status: 'scouted', attrs: attrsOf({ lo: 1, hi: 20 }, { Pace: 15 }) })).toEqual([]);
  });

  it('playerProblems_ReportsStatus_WhenNotAllowed', () => {
    expect(playerProblems({ uniqueId: '101', status: 'squad', attrs: attrsOf(12) })).toEqual(['status squad is not allowed']);
  });

  it('playerProblems_ReportsEachBadAttribute', () => {
    const attrs: Record<string, unknown> = { ...attrsOf(12), Pace: 25, Speed: 12 };
    delete attrs.Crossing;
    expect(playerProblems({ uniqueId: '101', status: 'roster', attrs })).toEqual([
      'Crossing is missing',
      'Pace must be a whole number from 1 to 20',
      'Speed is not an attribute',
    ]);
  });

  it('playerProblems_ReportsAttrs_WhenNotAnObject', () => {
    expect(playerProblems({ uniqueId: '101', status: 'roster', attrs: undefined })).toEqual(['attrs must hold the 47 attributes']);
  });

  it('playerProblems_ReportsUniqueId_WhenEmptyOrHasSlash', () => {
    for (const uniqueId of ['', '  ', 'a/b', undefined]) {
      expect(playerProblems({ uniqueId, status: 'roster', attrs: attrsOf(12) })).toEqual(['uniqueId must be a non-empty id without "/"']);
    }
  });
});
