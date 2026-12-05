import { describe, expect, it } from 'vitest';
import css from '../styles.css?raw';
import { TAG_COLORS, type TagColor } from '../data/types';
import { TAG_COLOR_LABELS, tagColor, tagColorStyle, tagPillClass } from './tagColor';

describe('tagColor', () => {
  it('tagColor_ReturnsTheTagsColour', () => {
    expect(tagColor({ color: 'orange' })).toBe('orange');
  });

  it('tagColor_ReturnsTeal_WhenTagHasNone', () => {
    expect(tagColor({})).toBe('teal');
  });

  it('tagColor_ReturnsTeal_WhenStoredNameUnknown', () => {
    expect(tagColor({ color: 'violet' as TagColor })).toBe('teal');
  });

  it('tagColorStyle_PointsAtTheColoursVariable', () => {
    expect(tagColorStyle('tan')).toEqual({ '--tag-color': 'var(--tag-tan)' });
  });

  it('tagPillClass_MarksTheChosenPill', () => {
    expect(tagPillClass(false)).toBe('pill tag-pill');
    expect(tagPillClass(true)).toBe('pill tag-pill active');
  });

  it('TAG_COLOR_LABELS_NamesEveryColour', () => {
    expect(TAG_COLORS.map((c) => TAG_COLOR_LABELS[c])).toEqual([
      'Teal', 'Blue', 'Pink', 'Orange', 'Lime', 'Tan', 'White', 'Slate',
    ]);
  });

  // The values the owner chose (docs/UI-DESIGN.md section 2).
  it('stylesCss_DefinesEveryTagColour', () => {
    const hex: Record<TagColor, string> = {
      teal: '#14b8a6', blue: '#3b82f6', pink: '#f472b6', orange: '#fb923c',
      lime: '#a3e635', tan: '#d4a373', white: '#f1f5f9', slate: '#94a3b8',
    };
    for (const color of TAG_COLORS) expect(css).toContain(`--tag-${color}: ${hex[color]};`);
    expect(css).toContain('--tag-text: #0f172a;');
  });
});
