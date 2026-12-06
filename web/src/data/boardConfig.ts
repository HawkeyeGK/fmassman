import { CARD_LAYOUT } from './boardLayout';
import { CARD_VIEWS, type Board, type BoardHeading, type BoardPoint, type PlayerStatus } from './types';

// The squad board rules that need no Firestore (docs/FM27-DESIGN.md section 12,
// docs/BUSINESS-RULES.md section 7). Pages and the store build changes here; data/boards.ts checks
// them again before writing.

/** A board as the app holds it: the stored fields without updatedAt, which the page never shows. */
export type BoardFields = Omit<Board, 'updatedAt'>;

export interface BoardWithId extends BoardFields {
  id: string;
}

/**
 * A change to a board's cards and headings, written in one update. place adds or moves cards,
 * remove takes cards off, and headings, when given, replaces the whole list.
 */
export interface BoardItemsEdit {
  place?: Record<string, BoardPoint>;
  remove?: string[];
  headings?: BoardHeading[];
}

/** Players with these statuses are taken off every board in the save (BUSINESS-RULES section 7). */
export const OFF_BOARD_STATUSES: readonly PlayerStatus[] = ['released', 'scoutedCuts'];

/** True when a status change takes the player's cards off the boards. */
export function leavesBoards(status: PlayerStatus | undefined): boolean {
  return status !== undefined && OFF_BOARD_STATUSES.includes(status);
}

/** Positions stay within this distance of the origin, so a runaway drag cannot store nonsense. */
export const MAX_COORDINATE = 1_000_000;

/** The trimmed text with runs of spaces joined, or null when nothing is left. */
export function normalizeText(raw: string): string | null {
  const text = raw.trim().replace(/\s+/g, ' ');
  return text === '' ? null : text;
}

/** Tab order: by order, then name for boards that share an order. */
export function sortBoards<T extends { order: number; name: string }>(boards: readonly T[]): T[] {
  return [...boards].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

function checkedName(raw: string): string {
  const name = normalizeText(raw);
  if (name === null) throw new Error('A board needs a name.');
  return name;
}

function findBoard<T extends { id: string }>(boards: readonly T[], id: string): T {
  const board = boards.find((b) => b.id === id);
  if (!board) throw new Error('That board does not exist.');
  return board;
}

/**
 * The tactic a board's cards use: the stored one while it still exists, otherwise undefined (No tactic).
 * A deleted tactic is not an error; the board simply behaves as it did with no tactic.
 */
export function boardTactic<T extends { id: string }>(board: Pick<BoardFields, 'tacticId'>, tactics: readonly T[] | null): T | undefined {
  if (board.tacticId === undefined || tactics === null) return undefined;
  return tactics.find((t) => t.id === board.tacticId);
}

/** The board with its tactic set, or cleared when tacticId is null. Nothing is stored for No tactic. */
export function withBoardTactic(board: BoardWithId, tacticId: string | null): BoardWithId {
  const { tacticId: _, ...rest } = board;
  return tacticId === null ? rest : { ...rest, tacticId };
}

/** A new, empty board after the last tab: it snaps to the grid and is laid out for the fixed card. */
export function newBoard(boards: readonly BoardWithId[], rawName: string): BoardFields {
  const name = checkedName(rawName);
  const order = boards.length === 0 ? 0 : Math.max(...boards.map((b) => b.order)) + 1;
  return { name, order, cardLayout: CARD_LAYOUT, snap: true, cards: {}, headings: [] };
}

export function renameBoard(boards: readonly BoardWithId[], id: string, rawName: string): BoardWithId {
  return { ...findBoard(boards, id), name: checkedName(rawName) };
}

/**
 * Moves a board's tab one place left or right. The boards are numbered by their new position and
 * only the ones whose order changes are returned.
 */
export function moveBoard(boards: readonly BoardWithId[], id: string, direction: 'left' | 'right'): { id: string; order: number }[] {
  findBoard(boards, id);
  const sorted = sortBoards(boards);
  const from = sorted.findIndex((b) => b.id === id);
  const to = direction === 'left' ? from - 1 : from + 1;
  if (to < 0 || to >= sorted.length) return [];
  [sorted[from], sorted[to]] = [sorted[to]!, sorted[from]!];
  return sorted.flatMap((b, order) => (b.order === order ? [] : [{ id: b.id, order }]));
}

/** The board with an items edit applied, as it will be stored. */
export function applyItemsEdit(board: BoardWithId, edit: BoardItemsEdit): BoardWithId {
  const cards = { ...board.cards, ...edit.place };
  for (const id of edit.remove ?? []) delete cards[id];
  return { ...board, cards, headings: edit.headings ?? board.headings };
}

/** Moves cards and headings to new positions. Headings not named keep theirs. */
export function moveItems(
  board: BoardWithId,
  cards: Record<string, BoardPoint>,
  headings: Record<string, BoardPoint>,
): BoardItemsEdit {
  const edit: BoardItemsEdit = {};
  const placed = Object.entries(cards).filter(([id]) => id in board.cards);
  if (placed.length > 0) edit.place = Object.fromEntries(placed);
  if (Object.keys(headings).length > 0) {
    edit.headings = board.headings.map((h) => (headings[h.id] ? { ...h, ...headings[h.id] } : h));
  }
  return edit;
}

/** Puts a player's card on the board. A player is on a board once, so a second drop just moves it. */
export function placeCard(uniqueId: string, at: BoardPoint): BoardItemsEdit {
  return { place: { [uniqueId]: { x: at.x, y: at.y } } };
}

/** Takes cards and headings off the board. */
export function removeItems(board: BoardWithId, cardIds: readonly string[], headingIds: readonly string[]): BoardItemsEdit {
  const edit: BoardItemsEdit = {};
  const remove = cardIds.filter((id) => id in board.cards);
  if (remove.length > 0) edit.remove = remove;
  const drop = new Set(headingIds);
  if (board.headings.some((h) => drop.has(h.id))) edit.headings = board.headings.filter((h) => !drop.has(h.id));
  return edit;
}

export function addHeading(board: BoardWithId, id: string, rawText: string, at: BoardPoint): BoardItemsEdit {
  const text = normalizeText(rawText);
  if (text === null) throw new Error('A heading needs some text.');
  return { headings: [...board.headings, { id, text, x: at.x, y: at.y }] };
}

export function renameHeading(board: BoardWithId, id: string, rawText: string): BoardItemsEdit {
  const text = normalizeText(rawText);
  if (text === null) throw new Error('A heading needs some text.');
  if (!board.headings.some((h) => h.id === id)) throw new Error('That heading is no longer on the board.');
  return { headings: board.headings.map((h) => (h.id === id ? { ...h, text } : h)) };
}

/** True when the edit changes nothing, so no write is needed. */
export function isEmptyEdit(edit: BoardItemsEdit): boolean {
  return Object.keys(edit.place ?? {}).length === 0 && (edit.remove ?? []).length === 0 && edit.headings === undefined;
}

/** Not blank, no slash, and not a name Firestore reserves (__name__). */
function usableKey(id: unknown): boolean {
  return typeof id === 'string' && id.trim() !== '' && !id.includes('/') && !/^__.*__$/.test(id);
}

function pointProblems(where: string, p: unknown): string[] {
  if (typeof p !== 'object' || p === null) return [`${where} must have a position`];
  const { x, y } = p as Record<string, unknown>;
  const ok = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= MAX_COORDINATE;
  return ok(x) && ok(y) ? [] : [`${where} must have a position within ${MAX_COORDINATE} of the origin`];
}

function headingsProblems(headings: unknown): string[] {
  if (!Array.isArray(headings)) return ['headings must be a list'];
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const h of headings as Record<string, unknown>[]) {
    if (!usableKey(h?.id)) problems.push('every heading needs an id');
    else if (ids.has(h.id as string)) problems.push(`heading ${String(h.id)} is listed twice`);
    else ids.add(h.id as string);
    if (typeof h?.text !== 'string' || normalizeText(h.text) === null) problems.push('a heading must have text');
    problems.push(...pointProblems('a heading', h));
  }
  return problems;
}

function cardsProblems(cards: unknown): string[] {
  if (typeof cards !== 'object' || cards === null || Array.isArray(cards)) return ['cards must be a map of positions'];
  return Object.entries(cards).flatMap(([id, p]) =>
    usableKey(id) ? pointProblems(`card ${id}`, p) : [`card id ${JSON.stringify(id)} cannot be used`],
  );
}

/** What is wrong with a whole board before it is written; empty when it is valid. */
export function boardProblems(board: Partial<Record<keyof BoardFields, unknown>>): string[] {
  const problems: string[] = [];
  if (typeof board.name !== 'string' || normalizeText(board.name) === null) problems.push('name must not be blank');
  if (typeof board.order !== 'number' || !Number.isInteger(board.order) || board.order < 0) {
    problems.push('order must be a whole number from 0');
  }
  // Only boards saved before the fixed card carry a card view; it is checked while they still do.
  if (board.cardView !== undefined && !(CARD_VIEWS as readonly unknown[]).includes(board.cardView)) {
    problems.push(`card view ${String(board.cardView)} is not allowed`);
  }
  if (board.cardLayout !== undefined && board.cardLayout !== CARD_LAYOUT) problems.push(`card layout ${String(board.cardLayout)} is not allowed`);
  if (board.tacticId !== undefined && !usableKey(board.tacticId)) problems.push('tactic id cannot be used');
  if (typeof board.snap !== 'boolean') problems.push('snap must be true or false');
  problems.push(...cardsProblems(board.cards), ...headingsProblems(board.headings));
  return problems;
}

/** What is wrong with an items edit before it is written; empty when it can be written. */
export function itemsEditProblems(edit: BoardItemsEdit): string[] {
  const problems: string[] = [];
  if (edit.place !== undefined) problems.push(...cardsProblems(edit.place));
  if (edit.remove !== undefined) {
    if (!Array.isArray(edit.remove) || !edit.remove.every(usableKey)) problems.push('removed cards must be player ids');
    else if (edit.remove.some((id) => edit.place && id in edit.place)) problems.push('a card cannot be placed and removed at once');
  }
  if (edit.headings !== undefined) problems.push(...headingsProblems(edit.headings));
  if (problems.length === 0 && isEmptyEdit(edit)) problems.push('nothing to change');
  return problems;
}
