import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  FieldPath,
  getDocs,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { firebase } from './firebase';
import { boardProblems, itemsEditProblems, sortBoards, type BoardFields, type BoardItemsEdit, type BoardWithId } from './boardConfig';
import type { Board } from './types';

// A save's squad boards (docs/FM27-DESIGN.md section 12). The store loads them once per save
// when the Boards page first opens. Every change is one write, sent once a drag ends.

function boardsOf(saveId: string) {
  return collection(firebase().db, 'saves', saveId, 'boards');
}

function boardRef(saveId: string, boardId: string) {
  if (boardId.trim() === '' || boardId.includes('/')) throw new Error('That board id cannot be used.');
  return doc(firebase().db, 'saves', saveId, 'boards', boardId);
}

/** Only the stored fields, checked, so an id or anything else on the object is never written. */
function stored(board: BoardFields): BoardFields {
  const fields: BoardFields = {
    name: board.name,
    order: board.order,
    cardView: board.cardView,
    snap: board.snap,
    cards: board.cards,
    headings: board.headings,
  };
  const problems = boardProblems(fields);
  if (problems.length > 0) throw new Error(`The board was not saved: ${problems.join('; ')}.`);
  return fields;
}

/** The save's boards in tab order. One read per board. */
export async function loadBoards(saveId: string): Promise<BoardWithId[]> {
  const snap = await getDocs(boardsOf(saveId));
  return sortBoards(
    snap.docs.map((d) => {
      const { updatedAt: _, ...fields } = d.data() as Board;
      return { ...fields, id: d.id };
    }),
  );
}

export async function createBoard(saveId: string, board: BoardFields): Promise<BoardWithId> {
  const fields = stored(board);
  const ref = await addDoc(boardsOf(saveId), { ...fields, updatedAt: serverTimestamp() });
  return { ...fields, id: ref.id };
}

/**
 * Checks the whole board, then writes only the named fields, so a change made from an older copy
 * cannot put back fields it did not change. Fails if the board has been deleted.
 */
export async function updateBoard(
  saveId: string,
  board: BoardWithId,
  fields: readonly ('name' | 'cardView' | 'snap')[],
): Promise<void> {
  const checked = stored(board);
  const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  for (const f of fields) patch[f] = checked[f];
  await updateDoc(boardRef(saveId, board.id), patch);
}

/** Writes new tab orders together, in one batch. */
export async function reorderBoards(saveId: string, changes: readonly { id: string; order: number }[]): Promise<void> {
  for (const c of changes) {
    if (!Number.isInteger(c.order) || c.order < 0) throw new Error('The boards were not reordered: order must be a whole number from 0.');
  }
  const batch = writeBatch(firebase().db);
  for (const c of changes) batch.update(boardRef(saveId, c.id), { order: c.order, updatedAt: serverTimestamp() });
  await batch.commit();
}

/**
 * Places, moves and removes cards and replaces the headings in one update. Each card is its own
 * field, so a change to some cards leaves the others as stored. Fails if the board has been deleted.
 */
export async function editBoardItems(saveId: string, boardId: string, edit: BoardItemsEdit): Promise<void> {
  const problems = itemsEditProblems(edit);
  if (problems.length > 0) throw new Error(`The board was not changed: ${problems.join('; ')}.`);
  const pairs: unknown[] = [];
  for (const [id, p] of Object.entries(edit.place ?? {})) pairs.push(new FieldPath('cards', id), { x: p.x, y: p.y });
  for (const id of edit.remove ?? []) pairs.push(new FieldPath('cards', id), deleteField());
  if (edit.headings !== undefined) {
    pairs.push('headings', edit.headings.map((h) => ({ id: h.id, text: h.text, x: h.x, y: h.y })));
  }
  const [field, value, ...more] = [...pairs, 'updatedAt', serverTimestamp()];
  await updateDoc(boardRef(saveId, boardId), field as FieldPath | string, value, ...more);
}

export async function deleteBoard(saveId: string, boardId: string): Promise<void> {
  await deleteDoc(boardRef(saveId, boardId));
}
