import { describe, expect, it } from 'vitest';
import { derived, totalAttributes } from './derived';
import { attrsOf } from './testAttrs';
import { plusMinus } from './score';
import { UNKNOWN } from './attrs';

// Ported from PlayerAnalyzerTests in the previous version, plus the FM27 rules for ranges,
// confidence and total attributes. Tests of FM26-only behavior (missing attribute groups read
// as 0) are not ported: every FM27 player has all 47 attributes.

describe('derived', () => {
  it('derived_CalculatesSpeedCorrectly', () => {
    expect(derived(attrsOf(1, { Pace: 10, Acceleration: 10 })).speed.value).toBe(50);
  });

  it('derived_CalculatesAthleticismCorrectly', () => {
    const attrs = attrsOf(1, { Pace: 15, Acceleration: 14, JumpingReach: 12, Strength: 11 });
    expect(derived(attrs).athleticism.value).toBe(65);
  });

  it('derived_AthleticismCarriesRangesAndUnknowns', () => {
    // 15, 12-16 (14), unknown (10), 11: 50 / 80; bottom 39 / 80, top 62 / 80
    const attrs = attrsOf(1, { Pace: 15, Acceleration: { lo: 12, hi: 16 }, JumpingReach: UNKNOWN, Strength: 11 });
    const athleticism = derived(attrs).athleticism;
    expect([athleticism.value, athleticism.low, athleticism.high]).toEqual([62.5, 48.8, 77.5]);
    expect(athleticism.confidence).toBeCloseTo((1 + (1 - 4 / 19) + 0 + 1) / 4, 10);
  });

  it('derived_CalculatesGegenpressCorrectly', () => {
    // (2 x 50 + 3 x 60) / 560 = 50%
    expect(derived(attrsOf(10)).gegenpress.value).toBe(50);
  });

  it('derived_CalculatesDNA', () => {
    expect(derived(attrsOf(10)).dna.value).toBe(50);
  });

  it('derived_CalculatesDirectAttack', () => {
    expect(derived(attrsOf(10)).directAttack.value).toBe(50);
  });

  it('derived_CalculatesPossessionAttack', () => {
    expect(derived(attrsOf(10)).possessionAttack.value).toBe(50);
  });

  it('derived_CalculatesAggressiveDefense', () => {
    expect(derived(attrsOf(10)).aggressiveDefense.value).toBe(50);
  });

  it('derived_CalculatesCautiousDefense', () => {
    expect(derived(attrsOf(10)).cautiousDefense.value).toBe(50);
  });

  it('derived_Returns100_WhenAllAttributesAre20', () => {
    const d = derived(attrsOf(20));
    for (const score of Object.values(d)) expect(score.value).toBe(100);
  });

  it('derived_UsesRangeMidpointRoundedDown', () => {
    // Pace exact 15, Acceleration 12-16 (14): (15 + 14) / 40 = 72.5%
    expect(derived(attrsOf(10, { Pace: 15, Acceleration: { lo: 12, hi: 16 } })).speed.value).toBe(72.5);
  });

  it('derived_ConfidenceIsWeightedCertainty_WhenRanged', () => {
    // The worked example in docs/FM27-DESIGN.md section 5: (1 + 0.79) / 2 = 89%
    const speed = derived(attrsOf(10, { Pace: 15, Acceleration: { lo: 12, hi: 16 } })).speed;
    expect(speed.confidence).toBeCloseTo((1 + (1 - 4 / 19)) / 2, 10);
    expect(Math.round(speed.confidence * 100)).toBe(89);
  });

  it('derived_ConfidenceIsOne_WhenAllExact', () => {
    for (const score of Object.values(derived(attrsOf(13)))) expect(score.confidence).toBe(1);
  });

  it('derived_LowAndHighSpanTheRanges', () => {
    const speed = derived(attrsOf(10, { Pace: 15, Acceleration: { lo: 12, hi: 16 } })).speed;
    expect(speed.low).toBe(67.5); // (15 + 12) / 40
    expect(speed.high).toBe(77.5); // (15 + 16) / 40
    expect(plusMinus(speed)).toBe(5);
  });

  it('derived_PlusMinusIsZero_WhenAllExact', () => {
    expect(plusMinus(derived(attrsOf(12)).dna)).toBe(0);
  });

  it('derived_UnknownAttributesSwingFullRange', () => {
    const speed = derived(attrsOf(UNKNOWN)).speed;
    expect([speed.value, speed.low, speed.high, speed.confidence]).toEqual([50, 5, 100, 0]);
  });
});

describe('totalAttributes', () => {
  it('totalAttributes_SumsThirtySixAttributes_WhenOutfield', () => {
    expect(totalAttributes(attrsOf(10), false).value).toBe(360);
  });

  it('totalAttributes_SumsThirtyFiveAttributes_WhenGoalkeeper', () => {
    expect(totalAttributes(attrsOf(10), true).value).toBe(350);
  });

  it('totalAttributes_IgnoresGoalkeepingAttributes_WhenOutfield', () => {
    expect(totalAttributes(attrsOf(10, { Reflexes: 20, Handling: 20 }), false).value).toBe(360);
  });

  it('totalAttributes_IncludesFirstTouchAndPassingButNotOtherTechnical_WhenGoalkeeper', () => {
    expect(totalAttributes(attrsOf(10, { FirstTouch: 20, Passing: 20, Finishing: 20 }), true).value).toBe(370);
  });

  it('totalAttributes_UsesCalculationValueAndSpansRanges', () => {
    const total = totalAttributes(attrsOf(10, { Pace: { lo: 13, hi: 18 } }), false);
    expect([total.value, total.low, total.high]).toEqual([365, 363, 368]);
    expect(total.confidence).toBeCloseTo((35 + (1 - 5 / 19)) / 36, 10);
  });
});
