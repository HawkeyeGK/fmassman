import { describe, expect, it } from 'vitest';
import {
  ATTR_KEYS, GOALKEEPER_ATTRS, GOALKEEPING, OUTFIELD_ATTRS, attrLabel, certaintyOf, highOf, isAttrKey, lowOf, UNKNOWN, valueOf,
} from './attrs';

describe('attrs', () => {
  it('attrKeys_HasFortySevenUniqueKeys', () => {
    expect(ATTR_KEYS).toHaveLength(47);
    expect(new Set(ATTR_KEYS).size).toBe(47);
  });

  it('valueOf_ReturnsNumber_WhenExact', () => {
    expect(valueOf(7)).toBe(7);
  });

  it('valueOf_ReturnsMidpointRoundedDown_WhenRange', () => {
    expect(valueOf({ lo: 15, hi: 20 })).toBe(17);
    expect(valueOf({ lo: 12, hi: 16 })).toBe(14);
  });

  it('valueOf_ReturnsTen_WhenUnknown', () => {
    expect(valueOf(UNKNOWN)).toBe(10);
  });

  it('lowOfAndHighOf_ReturnRangeEnds', () => {
    expect([lowOf({ lo: 13, hi: 18 }), highOf({ lo: 13, hi: 18 })]).toEqual([13, 18]);
    expect([lowOf(9), highOf(9)]).toEqual([9, 9]);
  });

  it('certaintyOf_ReturnsOne_WhenExact', () => {
    expect(certaintyOf(12)).toBe(1);
  });

  it('certaintyOf_ReturnsZero_WhenUnknown', () => {
    expect(certaintyOf(UNKNOWN)).toBe(0);
  });

  it('certaintyOf_CreditsNarrowRanges', () => {
    expect(certaintyOf({ lo: 12, hi: 16 })).toBeCloseTo(1 - 4 / 19, 10);
  });

  it('isAttrKey_RecognisesRoleAttributeNames', () => {
    expect(isAttrKey('RushingOut')).toBe(true);
    expect(isAttrKey('Rushing Out')).toBe(false);
  });

  it('outfieldAttrs_HasTheThirtySixNonGoalkeepingAttributes', () => {
    expect(OUTFIELD_ATTRS).toHaveLength(36);
    expect(OUTFIELD_ATTRS.some((k) => (GOALKEEPING as readonly string[]).includes(k))).toBe(false);
  });

  it('goalkeeperAttrs_HasGoalkeepingFirstTouchPassingMentalAndPhysical', () => {
    expect(GOALKEEPER_ATTRS).toHaveLength(35);
    expect(GOALKEEPER_ATTRS).toContain('FirstTouch');
    expect(GOALKEEPER_ATTRS).toContain('Passing');
    expect(GOALKEEPER_ATTRS).not.toContain('Finishing');
  });

  it('attrLabel_SplitsWords', () => {
    expect(attrLabel('Pace')).toBe('Pace');
    expect(attrLabel('FirstTouch')).toBe('First Touch');
    expect(attrLabel('OneOnOnes')).toBe('One On Ones');
  });
});
