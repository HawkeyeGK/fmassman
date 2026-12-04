import type { BoardPoint } from '../../data/types';

// Board maths with no React or DOM: snapping, pan and zoom, Fit and box selection
// (docs/FM27-DESIGN.md section 12). Board coordinates are what Firestore stores; screen
// coordinates are pixels from the top-left corner of the visible board area.

/** Where the board is shown: the screen position of the board's origin and the zoom. */
export interface View {
  x: number;
  y: number;
  zoom: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const GRID = 20;
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 2;
export const DEFAULT_VIEW: View = { x: 40, y: 40, zoom: 1 };

/** A position on the grid when snapping is on; otherwise rounded to a whole pixel. */
export function snapPoint(p: BoardPoint, snap: boolean): BoardPoint {
  const to = (n: number) => (snap ? Math.round(n / GRID) * GRID : Math.round(n));
  // Adding 0 turns -0 into 0, so a snapped position never stores -0.
  return { x: to(p.x) + 0, y: to(p.y) + 0 };
}

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function screenToBoard(p: BoardPoint, view: View): BoardPoint {
  return { x: (p.x - view.x) / view.zoom, y: (p.y - view.y) / view.zoom };
}

/** Zooms to the new level, keeping the board point under the screen point where it is. */
export function zoomAt(view: View, zoom: number, at: BoardPoint): View {
  const next = clampZoom(zoom);
  const fixed = screenToBoard(at, view);
  return { x: at.x - fixed.x * next, y: at.y - fixed.y * next, zoom: next };
}

/** The smallest rectangle around all the rectangles, or null when there are none. */
export function boundsOf(rects: readonly Rect[]): Rect | null {
  if (rects.length === 0) return null;
  const left = Math.min(...rects.map((r) => r.x));
  const top = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.width));
  const bottom = Math.max(...rects.map((r) => r.y + r.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * The view that shows every rectangle, centred, with a margin. It never zooms in past 100%, so a
 * board with a few cards does not show them huge. An empty board gets the default view.
 */
export function fitView(rects: readonly Rect[], screen: { width: number; height: number }, margin = 40): View {
  const bounds = boundsOf(rects);
  if (!bounds || screen.width <= 0 || screen.height <= 0) return DEFAULT_VIEW;
  const zoom = clampZoom(
    Math.min(1, (screen.width - 2 * margin) / Math.max(bounds.width, 1), (screen.height - 2 * margin) / Math.max(bounds.height, 1)),
  );
  return {
    x: screen.width / 2 - (bounds.x + bounds.width / 2) * zoom,
    y: screen.height / 2 - (bounds.y + bounds.height / 2) * zoom,
    zoom,
  };
}

/** The rectangle between two corners, whichever way the box was dragged. */
export function boxBetween(a: BoardPoint, b: BoardPoint): Rect {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) };
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** The ids of the items a selection box touches. */
export function idsInBox(box: Rect, items: readonly { id: string; rect: Rect }[]): string[] {
  return items.filter((i) => overlaps(box, i.rect)).map((i) => i.id);
}
