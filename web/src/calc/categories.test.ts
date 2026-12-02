import { describe, expect, it } from 'vitest';
import { categoryRank } from './categories';

// Ported from ScoutingConstantsTests in the previous version.

describe('categoryRank', () => {
  it('categoryRank_ReturnsCorrectIndex_ForKnownCategory', () => {
    expect(categoryRank('Goalkeeper')).toBe(0);
    expect(categoryRank('Center Back')).toBe(1);
    expect(categoryRank('Central Midfield')).toBe(5);
    expect(categoryRank('Striker')).toBe(9);
  });

  it('categoryRank_ReturnsDefault_ForUnknownCategory', () => {
    expect(categoryRank('Unknown Category')).toBe(99);
    expect(categoryRank('')).toBe(99);
  });
});
