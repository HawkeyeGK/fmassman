import type { BoardPoint, CardView } from './types';
import type { BoardWithId } from './boardConfig';

// The fixed board card size and the conversion of boards saved for the earlier card sizes
// (docs/FM27-DESIGN.md section 12; owner decisions, 2026-12-06). No Firebase and no React, so the
// store and the page share it.

/** The card every board shows: one size for every card (owner, 2026-12-06). */
export const CARD_WIDTH = 322;
export const CARD_HEIGHT = 176;

/** The stored marker for positions saved for this card size. A board without it holds the earlier layout. */
export const CARD_LAYOUT = 2;

/** The board's snap grid in board pixels. */
export const GRID = 20;

/** The card width of the earlier layout, and its height for each of the three views a board could choose. */
export const LEGACY_CARD_WIDTH = 200;
export const LEGACY_CARD_HEIGHTS: Record<CardView, number> = { roles: 98, contract: 116, registration: 98 };

/** A position on the grid when snapping is on; otherwise rounded to a whole pixel. */
export function snapPoint(p: BoardPoint, snap: boolean): BoardPoint {
  const to = (n: number) => (snap ? Math.round(n / GRID) * GRID : Math.round(n));
  // Adding 0 turns -0 into 0, so a snapped position never stores -0.
  return { x: to(p.x) + 0, y: to(p.y) + 0 };
}

/** True when the board's positions were saved for the earlier card size and are still to be converted. */
export function needsLayoutConversion(board: Pick<BoardWithId, 'cardLayout'>): boolean {
  return board.cardLayout !== CARD_LAYOUT;
}

/**
 * The board with its card and heading positions scaled from the earlier card size to the fixed one:
 * x by the width ratio and y by the height ratio of the view the board used, rounded to the grid when
 * the board snaps. The result carries the marker and no cardView. A board already converted is returned
 * as it is. The same input always gives the same output, so showing it and storing it agree.
 * A board whose cards sat closer than one grid step can overlap by up to that step after rounding.
 */
export function convertBoardLayout(board: BoardWithId): BoardWithId {
  if (!needsLayoutConversion(board)) return board;
  const known = converted.get(board);
  if (known) return known;
  const result = convert(board);
  converted.set(board, result);
  return result;
}

/** Conversions already made, by the stored board object, so the page keeps the same converted board between renders. */
const converted = new WeakMap<BoardWithId, BoardWithId>();

function convert(board: BoardWithId): BoardWithId {
  const fx = CARD_WIDTH / LEGACY_CARD_WIDTH;
  const fy = CARD_HEIGHT / LEGACY_CARD_HEIGHTS[board.cardView ?? 'roles'];
  const scale = (p: BoardPoint): BoardPoint => snapPoint({ x: p.x * fx, y: p.y * fy }, board.snap);
  const { cardView: _legacy, ...rest } = board;
  return {
    ...rest,
    cardLayout: CARD_LAYOUT,
    cards: Object.fromEntries(Object.entries(board.cards).map(([id, p]) => [id, scale(p)])),
    headings: board.headings.map((h) => ({ ...h, ...scale(h) })),
  };
}
