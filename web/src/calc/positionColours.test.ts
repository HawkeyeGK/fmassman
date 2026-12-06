import { describe, expect, it } from 'vitest';
import {
  COMBO_COLOURS,
  colourCategoryOf,
  comboCodeOf,
  comboColour,
  comboTitle,
  playerComboCode,
} from './positionColours';

describe('colourCategoryOf', () => {
  it.each([
    ['D (C)', 'CB'],
    ['D (L)', 'OB'],
    ['D (R)', 'OB'],
    ['WB (L)', 'OB'],
    ['WB (R)', 'OB'],
    ['DM', 'DM'],
    ['M (C)', 'CM'],
    ['AM (C)', 'AM'],
    ['AM (L)', 'W'],
    ['AM (R)', 'W'],
    ['M (L)', 'W'],
    ['M (R)', 'W'],
    ['ST (C)', 'CF'],
    ['GK', 'GK'],
  ])('colourCategoryOf_Maps%sTo%s', (position, category) => {
    expect(colourCategoryOf(position)).toBe(category);
  });

  it('colourCategoryOf_ReturnsNull_WhenPositionIsUnknown', () => {
    expect(colourCategoryOf('SW')).toBeNull();
    expect(colourCategoryOf('')).toBeNull();
  });
});

describe('comboCodeOf', () => {
  it('comboCodeOf_ReturnsGK_ForAGoalkeeper', () => {
    expect(comboCodeOf('GK', ['GK'])).toBe('GK');
  });

  it('comboCodeOf_ReturnsPlainCategory_WhenNoComboIsCovered', () => {
    expect(comboCodeOf('D (C)', ['D (C)'])).toBe('CB');
    expect(comboCodeOf('ST (C)', ['ST (C)'])).toBe('CF');
    expect(comboCodeOf('M (L)', ['M (L)'])).toBe('W');
  });

  it('comboCodeOf_ReturnsNull_WhenBestPosHasNoCategory', () => {
    expect(comboCodeOf('SW', ['D (C)', 'DM'])).toBeNull();
  });

  it.each([
    ['ST (C)', ['ST (C)', 'AM (C)', 'AM (R)'], 'CF/AM/W'],
    ['M (C)', ['M (C)', 'DM', 'AM (C)'], 'CM/DM/AM'],
    ['D (C)', ['D (C)', 'DM'], 'CB/DM'],
    ['D (C)', ['D (C)', 'D (L)'], 'CB/OB'],
    ['D (R)', ['D (R)', 'AM (R)'], 'OB/W'],
    ['M (C)', ['M (C)', 'DM'], 'CM/DM'],
    ['AM (C)', ['AM (C)', 'M (C)'], 'AM/CM'],
    ['ST (C)', ['ST (C)', 'AM (L)'], 'CF/W'],
    ['ST (C)', ['ST (C)', 'AM (C)'], 'CF/AM'],
  ])('comboCodeOf_Returns_%s_%s_%s', (bestPos, list, code) => {
    expect(comboCodeOf(bestPos, list)).toBe(code);
  });

  it('comboCodeOf_PrefersTheLargestCombo_WhenSeveralMatch', () => {
    // CF/AM and CF/W also match, but CF/AM/W is larger.
    expect(comboCodeOf('ST (C)', ['ST (C)', 'AM (C)', 'AM (L)'])).toBe('CF/AM/W');
    // CM/DM and AM/CM also match, but CM/DM/AM is larger.
    expect(comboCodeOf('M (C)', ['M (C)', 'DM', 'AM (C)'])).toBe('CM/DM/AM');
  });

  it('comboCodeOf_UsesPriorityOrder_WhenCombosTieOnSize', () => {
    // CM/DM comes before AM/CM in the owner's list, but needs DM; both fit this player's M (C) best.
    expect(comboCodeOf('M (C)', ['M (C)', 'DM', 'AM (C)'])).toBe('CM/DM/AM');
    // Best Pos AM (C) with CM and DM: CM/DM/AM (3) beats AM/CM (2).
    expect(comboCodeOf('AM (C)', ['AM (C)', 'M (C)', 'DM'])).toBe('CM/DM/AM');
    // CB and OB and W: CB/OB and OB/W tie; CB/OB is earlier, and only it includes the best category CB.
    expect(comboCodeOf('D (C)', ['D (C)', 'D (L)', 'AM (L)'])).toBe('CB/OB');
    expect(comboCodeOf('D (L)', ['D (C)', 'D (L)', 'AM (L)'])).toBe('CB/OB');
  });

  it('comboCodeOf_RequiresTheComboToIncludeTheBestPosCategory', () => {
    // Best Pos is a winger, so only combos with W apply; CF/AM/W is the largest the player covers.
    expect(comboCodeOf('AM (L)', ['AM (L)', 'ST (C)', 'AM (C)'])).toBe('CF/AM/W');
    expect(comboCodeOf('DM', ['DM', 'ST (C)'])).toBe('DM');
  });

  it('comboCodeOf_IgnoresUnmappedPositionsInTheList', () => {
    expect(comboCodeOf('D (C)', ['D (C)', 'SW', 'DM'])).toBe('CB/DM');
  });

  it('comboCodeOf_CountsBestPosEvenWhenTheListLeavesItOut', () => {
    expect(comboCodeOf('D (C)', ['DM'])).toBe('CB/DM');
  });
});

describe('COMBO_COLOURS', () => {
  it('COMBO_COLOURS_HasTheApprovedPalette', () => {
    const table = Object.fromEntries(COMBO_COLOURS.map((c) => [c.code, [c.background, c.color]]));
    expect(table).toEqual({
      GK: ['#64748b', '#ffffff'],
      CB: ['#3b82f6', '#0f172a'],
      'CB/OB': ['#7dc0fb', '#0f172a'],
      OB: ['#cfeafe', '#0f172a'],
      'OB/W': ['#d9f99d', '#0f172a'],
      'CB/DM': ['#166534', '#ffffff'],
      DM: ['#0f766e', '#ffffff'],
      'CM/DM': ['#2dd4bf', '#0f172a'],
      CM: ['#4ade80', '#0f172a'],
      'CM/DM/AM': ['#65a30d', '#0f172a'],
      'AM/CM': ['#a3e635', '#0f172a'],
      AM: ['#fb923c', '#0f172a'],
      W: ['#facc15', '#0f172a'],
      'CF/W': ['#f9a8d4', '#0f172a'],
      'CF/AM': ['#ea580c', '#0f172a'],
      'CF/AM/W': ['#c084fc', '#0f172a'],
      CF: ['#f87171', '#0f172a'],
    });
  });

  it('comboCodeOf_ReturnsOnlyCodesInThePalette', () => {
    for (const best of ['GK', 'D (C)', 'D (L)', 'WB (R)', 'DM', 'M (C)', 'M (L)', 'AM (C)', 'AM (R)', 'ST (C)']) {
      const all = ['GK', 'D (C)', 'D (L)', 'DM', 'M (C)', 'AM (C)', 'AM (L)', 'ST (C)'];
      expect(comboColour(comboCodeOf(best, all)!)).not.toBeNull();
    }
  });

  it('comboColour_ReturnsNull_WhenCodeIsUnknown', () => {
    expect(comboColour('DM/GK')).toBeNull();
  });
});

describe('comboTitle', () => {
  it('comboTitle_NamesEachPosition', () => {
    expect(comboTitle('CB/DM')).toBe('CB/DM: Center back, Defensive midfield');
    expect(comboTitle('GK')).toBe('GK: Goalkeeper');
  });
});

describe('playerComboCode', () => {
  const base = { bestPos: 'D (C)', positionList: ['D (C)', 'DM'] };

  it('playerComboCode_UsesTheGamePositions_WhenThereIsNoOverride', () => {
    expect(playerComboCode(base)).toBe('CB/DM');
    expect(playerComboCode({ ...base, colourCombo: null })).toBe('CB/DM');
  });

  it('playerComboCode_UsesTheOverride_WhenItIsAKnownCode', () => {
    expect(playerComboCode({ ...base, colourCombo: 'CF/W' })).toBe('CF/W');
  });

  it('playerComboCode_IgnoresAnOverrideThatIsNotAKnownCode', () => {
    expect(playerComboCode({ ...base, colourCombo: 'XX' })).toBe('CB/DM');
  });

  it('playerComboCode_UsesTheOverride_WhenBestPosIsUnmapped', () => {
    expect(playerComboCode({ bestPos: 'SW', positionList: [], colourCombo: 'CB' })).toBe('CB');
    expect(playerComboCode({ bestPos: 'SW', positionList: [] })).toBeNull();
  });
});
