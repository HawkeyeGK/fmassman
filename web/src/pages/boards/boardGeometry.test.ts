import { describe, expect, it } from 'vitest';
import { boundsOf, boxBetween, clampZoom, DEFAULT_VIEW, fitView, idsInBox, screenToBoard, snapPoint, zoomAt } from './boardGeometry';

describe('boardGeometry', () => {
  it('snapPoint_RoundsToTheGrid_WhenSnapOn', () => {
    expect(snapPoint({ x: 29, y: 31 }, true)).toEqual({ x: 20, y: 40 });
    expect(snapPoint({ x: -9, y: -11 }, true)).toEqual({ x: 0, y: -20 });
    expect(Object.is(snapPoint({ x: -9, y: 0 }, true).x, -0)).toBe(false);
  });

  it('snapPoint_RoundsToWholePixels_WhenSnapOff', () => {
    expect(snapPoint({ x: 29.4, y: 31.6 }, false)).toEqual({ x: 29, y: 32 });
  });

  it('clampZoom_KeepsZoomBetween25And200Percent', () => {
    expect(clampZoom(0.1)).toBe(0.25);
    expect(clampZoom(3)).toBe(2);
    expect(clampZoom(1.5)).toBe(1.5);
  });

  it('screenToBoard_UndoesPanAndZoom', () => {
    expect(screenToBoard({ x: 140, y: 90 }, { x: 40, y: 10, zoom: 2 })).toEqual({ x: 50, y: 40 });
  });

  it('zoomAt_KeepsThePointUnderThePointer', () => {
    const view = { x: 40, y: 10, zoom: 1 };
    const at = { x: 240, y: 110 };
    const before = screenToBoard(at, view);
    const next = zoomAt(view, 1.5, at);
    expect(next.zoom).toBe(1.5);
    expect(screenToBoard(at, next)).toEqual(before);
  });

  it('zoomAt_StopsAtTheLimits', () => {
    expect(zoomAt(DEFAULT_VIEW, 10, { x: 0, y: 0 }).zoom).toBe(2);
  });

  it('boundsOf_SurroundsEveryRect', () => {
    expect(
      boundsOf([
        { x: 0, y: 0, width: 200, height: 100 },
        { x: -40, y: 300, width: 100, height: 30 },
      ]),
    ).toEqual({ x: -40, y: 0, width: 240, height: 330 });
    expect(boundsOf([])).toBeNull();
  });

  it('fitView_CentresTheItems_AndNeverZoomsPast100Percent', () => {
    const view = fitView([{ x: 100, y: 100, width: 200, height: 100 }], { width: 1000, height: 600 });
    expect(view).toEqual({ x: 300, y: 150, zoom: 1 });
  });

  it('fitView_ZoomsOut_ToShowEverything', () => {
    const view = fitView([{ x: 0, y: 0, width: 1840, height: 400 }], { width: 1000, height: 600 });
    expect(view.zoom).toBe(0.5);
    // The board's centre lands on the screen's centre.
    expect(screenToBoard({ x: 500, y: 300 }, view)).toEqual({ x: 920, y: 200 });
  });

  it('fitView_GivesTheDefault_WhenEmpty', () => {
    expect(fitView([], { width: 1000, height: 600 })).toEqual(DEFAULT_VIEW);
  });

  it('boxBetween_WorksInAnyDirection', () => {
    expect(boxBetween({ x: 100, y: 50 }, { x: 20, y: 80 })).toEqual({ x: 20, y: 50, width: 80, height: 30 });
  });

  it('idsInBox_PicksItemsTheBoxTouches', () => {
    const items = [
      { id: 'a', rect: { x: 0, y: 0, width: 200, height: 100 } },
      { id: 'b', rect: { x: 300, y: 0, width: 200, height: 100 } },
      { id: 'c', rect: { x: 0, y: 200, width: 200, height: 100 } },
    ];
    expect(idsInBox({ x: 150, y: 50, width: 200, height: 20 }, items)).toEqual(['a', 'b']);
    // Edges that only meet do not count.
    expect(idsInBox({ x: 200, y: 100, width: 100, height: 100 }, items)).toEqual([]);
  });
});
