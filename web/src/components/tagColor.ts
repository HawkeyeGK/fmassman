import type { CSSProperties } from 'react';
import { TAG_COLORS, type Tag, type TagColor } from '../data/types';

// How a tag's colour is shown (docs/UI-DESIGN.md section 2). The colours themselves are the
// --tag-* variables in styles.css, so the palette can change without touching stored tags.

export const TAG_COLOR_LABELS: Record<TagColor, string> = {
  teal: 'Teal',
  blue: 'Blue',
  pink: 'Pink',
  orange: 'Orange',
  lime: 'Lime',
  tan: 'Tan',
  white: 'White',
  slate: 'Slate',
};

/** The colour a tag shows in: teal when it has none, or a name that is not in the palette. */
export function tagColor(tag: Pick<Tag, 'color'>): TagColor {
  return tag.color !== undefined && TAG_COLORS.includes(tag.color) ? tag.color : 'teal';
}

/** Sets --tag-color, which the .tag-pill and .tag-dot classes use. */
export function tagColorStyle(color: TagColor): CSSProperties {
  return { '--tag-color': `var(--tag-${color})` } as CSSProperties;
}

/** The classes of a tag filter pill. */
export function tagPillClass(chosen: boolean): string {
  return `pill tag-pill${chosen ? ' active' : ''}`;
}
