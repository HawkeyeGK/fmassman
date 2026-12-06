import { describe, expect, it } from 'vitest';
import type { BoardWithId } from './boardConfig';
import { boardProblems } from './boardConfig';
import { CARD_HEIGHT, CARD_LAYOUT, CARD_WIDTH, convertBoardLayout, needsLayoutConversion, snapPoint } from './boardLayout';

function board(overrides: Partial<BoardWithId> = {}): BoardWithId {
  return { id: 'b', name: 'Depth', order: 0, cardView: 'roles', snap: true, cards: {}, headings: [], ...overrides };
}

describe('boardLayout', () => {
  it('needsLayoutConversion_TrueUntilTheMarkerIsSet', () => {
    expect(needsLayoutConversion(board())).toBe(true);
    expect(needsLayoutConversion(board({ cardLayout: CARD_LAYOUT }))).toBe(false);
  });

  it('convertBoardLayout_ScalesCardsAndHeadings_ByTheWidthAndHeightRatios', () => {
    const converted = convertBoardLayout(
      board({ snap: false, cards: { a: { x: 200, y: 98 }, b: { x: 0, y: 0 } }, headings: [{ id: 'h', text: 'GK', x: 100, y: 49 }] }),
    );
    expect(converted.cards).toEqual({ a: { x: CARD_WIDTH, y: CARD_HEIGHT }, b: { x: 0, y: 0 } });
    expect(converted.headings).toEqual([{ id: 'h', text: 'GK', x: 161, y: 88 }]);
  });

  it('convertBoardLayout_UsesTheHeightOfTheBoardsOldView', () => {
    const cards = { a: { x: 0, y: 116 } };
    expect(convertBoardLayout(board({ snap: false, cardView: 'contract', cards })).cards.a).toEqual({ x: 0, y: CARD_HEIGHT });
    expect(convertBoardLayout(board({ snap: false, cardView: 'registration', cards })).cards.a!.y).toBe(Math.round((116 * CARD_HEIGHT) / 98));
  });

  it('convertBoardLayout_RoundsToTheGrid_WhenSnapIsOn', () => {
    const converted = convertBoardLayout(board({ snap: true, cards: { a: { x: 100, y: 60 } } }));
    expect(converted.cards.a).toEqual({ x: 160, y: 100 });
  });

  it('convertBoardLayout_SetsTheMarker_AndDropsCardView', () => {
    const converted = convertBoardLayout(board());
    expect(converted.cardLayout).toBe(CARD_LAYOUT);
    expect(converted).not.toHaveProperty('cardView');
    expect(boardProblems(converted)).toEqual([]);
  });

  it('convertBoardLayout_TreatsAMissingCardViewAsRoles', () => {
    const { cardView: _, ...noView } = board({ snap: false, cards: { a: { x: 0, y: 98 } } });
    expect(convertBoardLayout(noView).cards.a!.y).toBe(CARD_HEIGHT);
  });

  it('convertBoardLayout_ReturnsAConvertedBoardUnchanged', () => {
    const done = board({ cardLayout: CARD_LAYOUT, cards: { a: { x: 7, y: 9 } } });
    expect(convertBoardLayout(done)).toBe(done);
  });

  it('convertBoardLayout_ReturnsTheSameResultForTheSameBoard', () => {
    const stored = board({ cards: { a: { x: 20, y: 20 } } });
    expect(convertBoardLayout(stored)).toBe(convertBoardLayout(stored));
  });

  it('convertBoardLayout_DoesNotChangeTheStoredBoard', () => {
    const stored = board({ cards: { a: { x: 20, y: 20 } } });
    convertBoardLayout(stored);
    expect(stored.cards.a).toEqual({ x: 20, y: 20 });
    expect(stored.cardView).toBe('roles');
  });

  it('convertBoardLayout_KeepsCardsApart_WhenTheyHadAGridStepBetweenThem', () => {
    // A grid of old cards, each a grid step apart, laid out as an owner might.
    const cards: BoardWithId['cards'] = {};
    for (let col = 0; col < 5; col++) for (let row = 0; row < 4; row++) cards[`${col}-${row}`] = { x: col * 220, y: row * 120 };
    for (const cardView of ['roles', 'contract', 'registration'] as const) {
      const converted = convertBoardLayout(board({ cardView, cards }));
      const rects = Object.values(converted.cards).map((p) => ({ ...p, w: CARD_WIDTH, h: CARD_HEIGHT }));
      for (const a of rects) {
        for (const b of rects) {
          if (a === b) continue;
          const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
          expect(apart).toBe(true);
        }
      }
    }
  });

  it('convertBoardLayout_NeverStoresNegativeZero', () => {
    const converted = convertBoardLayout(board({ cards: { a: { x: -1, y: -1 } } }));
    expect(Object.is(converted.cards.a!.x, -0)).toBe(false);
  });

  it('snapPoint_RoundsToTheGridOrToAWholePixel', () => {
    expect(snapPoint({ x: 31, y: 9 }, true)).toEqual({ x: 40, y: 0 });
    expect(snapPoint({ x: 31.4, y: 9.6 }, false)).toEqual({ x: 31, y: 10 });
  });
});

describe('boardProblems layout fields', () => {
  const fields = { name: 'A', order: 0, snap: true, cards: {}, headings: [] };
  it('boardProblems_AllowsABoardWithOrWithoutTheLayoutFields', () => {
    expect(boardProblems(fields)).toEqual([]);
    expect(boardProblems({ ...fields, cardLayout: 2 })).toEqual([]);
    expect(boardProblems({ ...fields, cardView: 'contract' })).toEqual([]);
  });
  it('boardProblems_RejectsAnUnknownCardLayout', () => {
    expect(boardProblems({ ...fields, cardLayout: 3 })).toEqual(['card layout 3 is not allowed']);
  });
});
