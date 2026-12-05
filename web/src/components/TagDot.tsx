import type { TagColor } from '../data/types';
import { tagColorStyle } from './tagColor';

/** A small dot in a tag colour, beside a tag's name. */
export function TagDot({ color }: { color: TagColor }) {
  return <span className="tag-dot" style={tagColorStyle(color)} aria-hidden="true" />;
}
