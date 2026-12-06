import { describe, expect, it } from 'vitest';
import {
  addHeading,
  applyItemsEdit,
  boardProblems,
  boardTactic,
  isEmptyEdit,
  itemsEditProblems,
  leavesBoards,
  moveBoard,
  moveItems,
  newBoard,
  placeCard,
  removeItems,
  renameBoard,
  renameHeading,
  sortBoards,
  withBoardTactic,
  type BoardWithId,
} from './boardConfig';

function board(id: string, order: number, overrides: Partial<BoardWithId> = {}): BoardWithId {
  return { id, name: `Board ${id}`, order, cardView: 'roles', snap: true, cards: {}, headings: [], ...overrides };
}

describe('boardConfig', () => {
  it('leavesBoards_OnlyForReleasedAndScoutedCuts', () => {
    expect(leavesBoards('released')).toBe(true);
    expect(leavesBoards('scoutedCuts')).toBe(true);
    expect(leavesBoards('roster')).toBe(false);
    expect(leavesBoards('scouted')).toBe(false);
    expect(leavesBoards(undefined)).toBe(false);
  });

  it('newBoard_IsEmptyAfterTheLastTab', () => {
    expect(newBoard([board('a', 0), board('b', 4)], '  Squad   depth ')).toEqual({
      name: 'Squad depth',
      order: 5,
      cardLayout: 2,
      snap: true,
      cards: {},
      headings: [],
    });
    expect(newBoard([], 'First').order).toBe(0);
  });

  it('newBoard_Throws_WhenNameBlank', () => {
    expect(() => newBoard([], '   ')).toThrow('A board needs a name.');
  });

  it('renameBoard_TrimsTheName', () => {
    expect(renameBoard([board('a', 0)], 'a', ' Registration ').name).toBe('Registration');
  });

  it('renameBoard_Throws_WhenBoardMissing', () => {
    expect(() => renameBoard([board('a', 0)], 'x', 'New')).toThrow('That board does not exist.');
  });

  it('sortBoards_ByOrderThenName', () => {
    const list = [board('c', 1), board('b', 0, { name: 'Zed' }), board('a', 0, { name: 'Alpha' })];
    expect(sortBoards(list).map((b) => b.id)).toEqual(['a', 'b', 'c']);
  });

  it('moveBoard_SwapsWithTheNeighbour', () => {
    const list = [board('a', 0), board('b', 1), board('c', 2)];
    expect(moveBoard(list, 'c', 'left')).toEqual([
      { id: 'c', order: 1 },
      { id: 'b', order: 2 },
    ]);
    expect(moveBoard(list, 'a', 'right')).toEqual([
      { id: 'b', order: 0 },
      { id: 'a', order: 1 },
    ]);
  });

  it('moveBoard_ReturnsNothing_AtTheEnds', () => {
    const list = [board('a', 0), board('b', 1)];
    expect(moveBoard(list, 'a', 'left')).toEqual([]);
    expect(moveBoard(list, 'b', 'right')).toEqual([]);
  });

  it('moveBoard_RenumbersBoardsThatShareAnOrder', () => {
    const list = [board('a', 0, { name: 'A' }), board('b', 0, { name: 'B' }), board('c', 0, { name: 'C' })];
    // Changes come back in the new tab order.
    expect(moveBoard(list, 'c', 'left')).toEqual([
      { id: 'c', order: 1 },
      { id: 'b', order: 2 },
    ]);
  });

  it('placeCard_AddsOrMovesOneCard', () => {
    const b = board('a', 0, { cards: { '1': { x: 0, y: 0 } } });
    expect(applyItemsEdit(b, placeCard('2', { x: 20, y: 40 })).cards).toEqual({ '1': { x: 0, y: 0 }, '2': { x: 20, y: 40 } });
    // A player is on a board once, so placing them again moves the card.
    expect(applyItemsEdit(b, placeCard('1', { x: 60, y: 0 })).cards).toEqual({ '1': { x: 60, y: 0 } });
  });

  it('moveItems_MovesCardsAndHeadingsOnTheBoard_AndIgnoresOthers', () => {
    const b = board('a', 0, {
      cards: { '1': { x: 0, y: 0 } },
      headings: [
        { id: 'h1', text: 'Keepers', x: 0, y: 0 },
        { id: 'h2', text: 'Defence', x: 200, y: 0 },
      ],
    });
    const edit = moveItems(b, { '1': { x: 40, y: 40 }, gone: { x: 1, y: 1 } }, { h2: { x: 220, y: 20 } });
    expect(edit.place).toEqual({ '1': { x: 40, y: 40 } });
    expect(edit.headings).toEqual([
      { id: 'h1', text: 'Keepers', x: 0, y: 0 },
      { id: 'h2', text: 'Defence', x: 220, y: 20 },
    ]);
  });

  it('removeItems_TakesCardsAndHeadingsOff', () => {
    const b = board('a', 0, {
      cards: { '1': { x: 0, y: 0 }, '2': { x: 0, y: 120 } },
      headings: [{ id: 'h1', text: 'Keepers', x: 0, y: 0 }],
    });
    const edit = removeItems(b, ['1', 'gone'], ['h1']);
    expect(edit).toEqual({ remove: ['1'], headings: [] });
    expect(applyItemsEdit(b, edit)).toEqual({ ...b, cards: { '2': { x: 0, y: 120 } }, headings: [] });
  });

  it('removeItems_IsEmpty_WhenNothingIsOnTheBoard', () => {
    expect(isEmptyEdit(removeItems(board('a', 0), ['1'], ['h1']))).toBe(true);
  });

  it('addHeading_AppendsTrimmedText', () => {
    const edit = addHeading(board('a', 0), 'h1', '  Senior   list ', { x: 40, y: 20 });
    expect(edit.headings).toEqual([{ id: 'h1', text: 'Senior list', x: 40, y: 20 }]);
  });

  it('addHeading_Throws_WhenTextBlank', () => {
    expect(() => addHeading(board('a', 0), 'h1', ' ', { x: 0, y: 0 })).toThrow('A heading needs some text.');
  });

  it('renameHeading_ChangesOnlyThatHeading', () => {
    const b = board('a', 0, {
      headings: [
        { id: 'h1', text: 'Keepers', x: 0, y: 0 },
        { id: 'h2', text: 'Defence', x: 200, y: 0 },
      ],
    });
    expect(renameHeading(b, 'h2', 'Back four').headings).toEqual([
      { id: 'h1', text: 'Keepers', x: 0, y: 0 },
      { id: 'h2', text: 'Back four', x: 200, y: 0 },
    ]);
    expect(() => renameHeading(b, 'h9', 'X')).toThrow('That heading is no longer on the board.');
  });

  it('newBoard_HasNoTactic', () => {
    expect(newBoard([], 'Depth')).not.toHaveProperty('tacticId');
  });

  it('boardTactic_GivesTheStoredTactic_WhenItExists', () => {
    const tactics = [{ id: 't1', name: 'A' }, { id: 't2', name: 'B' }];
    expect(boardTactic(board('a', 0, { tacticId: 't2' }), tactics)).toBe(tactics[1]);
  });

  it('boardTactic_IsUndefined_WhenNoTacticOrTheTacticWasDeletedOrNotLoaded', () => {
    const tactics = [{ id: 't1', name: 'A' }];
    expect(boardTactic(board('a', 0), tactics)).toBeUndefined();
    expect(boardTactic(board('a', 0, { tacticId: 'gone' }), tactics)).toBeUndefined();
    expect(boardTactic(board('a', 0, { tacticId: 't1' }), null)).toBeUndefined();
  });

  it('withBoardTactic_SetsAndClearsTheTactic', () => {
    const b = board('a', 0);
    expect(withBoardTactic(b, 't1').tacticId).toBe('t1');
    expect(withBoardTactic(withBoardTactic(b, 't1'), 't2').tacticId).toBe('t2');
    expect(withBoardTactic(withBoardTactic(b, 't1'), null)).not.toHaveProperty('tacticId');
  });

  it('boardProblems_RejectsATacticIdThatCannotBeUsed', () => {
    const { id: _, ...fields } = board('a', 0);
    expect(boardProblems({ ...fields, tacticId: 't1' })).toEqual([]);
    for (const tacticId of ['', ' ', 'a/b', 7]) {
      expect(boardProblems({ ...fields, tacticId })).toEqual(['tactic id cannot be used']);
    }
  });

  it('boardProblems_Empty_WhenValid', () => {
    const { id: _, ...fields } = board('a', 0, {
      cards: { '2000281611': { x: -40, y: 1.5 } },
      headings: [{ id: 'h1', text: 'Keepers', x: 0, y: 0 }],
    });
    expect(boardProblems(fields)).toEqual([]);
  });

  it('boardProblems_ListsEveryProblem', () => {
    expect(
      boardProblems({
        name: ' ',
        order: -1,
        cardView: 'pitch',
        snap: 'yes',
        cards: { 'a/b': { x: 0, y: 0 }, '1': { x: Number.NaN, y: 0 }, '2': { x: 2_000_000, y: 0 } },
        headings: [
          { id: 'h1', text: '', x: 0, y: 0 },
          { id: 'h1', text: 'Twice', x: 0, y: 0 },
        ],
      }),
    ).toEqual([
      'name must not be blank',
      'order must be a whole number from 0',
      'card view pitch is not allowed',
      'snap must be true or false',
      // Number-like keys come first in a JavaScript object, whatever order they were written in.
      'card 1 must have a position within 1000000 of the origin',
      'card 2 must have a position within 1000000 of the origin',
      'card id "a/b" cannot be used',
      'a heading must have text',
      'heading h1 is listed twice',
    ]);
  });

  it('itemsEditProblems_RefusesEmptyAndConflictingEdits', () => {
    expect(itemsEditProblems({})).toEqual(['nothing to change']);
    expect(itemsEditProblems({ place: { '1': { x: 0, y: 0 } }, remove: ['1'] })).toEqual([
      'a card cannot be placed and removed at once',
    ]);
    expect(itemsEditProblems({ remove: [''] })).toEqual(['removed cards must be player ids']);
    // Firestore reserves names like __name__.
    expect(itemsEditProblems({ place: { __name__: { x: 0, y: 0 } } })).toEqual(['card id "__name__" cannot be used']);
    expect(itemsEditProblems({ headings: [] })).toEqual([]);
  });
});
