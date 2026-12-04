import {
  collection,
  deleteField,
  doc,
  FieldPath,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore';
import { leavesBoards } from './boardConfig';
import { firebase } from './firebase';
import { editProblems, type PlayerEdit } from './playerEdits';
import type { Board, Player, PlayerInput } from './types';
import { playerProblems } from './validate';

// A save's players. Pages get them from the store, which calls loadPlayers once per session.

/** Every player in the save, with one-time reads (one per player). */
export async function loadPlayers(saveId: string): Promise<Player[]> {
  const snap = await getDocs(collection(firebase().db, 'saves', saveId, 'players'));
  return snap.docs.map((d) => d.data() as Player);
}

/** Writes one player (the whole document) and returns it as stored. */
export async function writePlayer(saveId: string, player: PlayerInput): Promise<Player> {
  const problems = playerProblems(player);
  if (problems.length > 0) throw new Error(`Player ${player.uniqueId} was not saved: ${problems.join('; ')}.`);
  const ref = doc(firebase().db, 'saves', saveId, 'players', player.uniqueId);
  await setDoc(ref, { ...player, updatedAt: serverTimestamp() });
  // One read so the store holds the server's updatedAt rather than a browser-clock guess.
  const snap = await getDoc(ref);
  return snap.data() as Player;
}

function usableId(uniqueId: string): boolean {
  return uniqueId.trim() !== '' && !uniqueId.includes('/');
}

/**
 * Adds to the batch the removal of the player's card from every board of the save that has one
 * (BUSINESS-RULES section 7). The save's boards are read first: one read per board. A board
 * deleted between the read and the commit fails the whole batch, so nothing is half done. A batch
 * holds up to 500 writes, far more than a save's boards.
 */
async function removeCards(batch: WriteBatch, saveId: string, uniqueId: string): Promise<void> {
  const db = firebase().db;
  const boards = await getDocs(collection(db, 'saves', saveId, 'boards'));
  for (const board of boards.docs) {
    if (!Object.hasOwn((board.data() as Partial<Board>).cards ?? {}, uniqueId)) continue;
    batch.update(board.ref, new FieldPath('cards', uniqueId), deleteField(), 'updatedAt', serverTimestamp());
  }
}

/**
 * Changes only the edit's fields of a stored player and returns the player as stored. Fails when
 * the player is not stored, so an edit never creates a half-filled player. A change to Released
 * or Scouted Cuts also takes the player's cards off every board, in the same batch.
 */
export async function updatePlayer(saveId: string, uniqueId: string, edit: PlayerEdit): Promise<Player> {
  const problems = usableId(uniqueId) ? editProblems(edit) : ['that player id cannot be used'];
  if (problems.length > 0) throw new Error(`Player ${uniqueId} was not changed: ${problems.join('; ')}.`);
  const db = firebase().db;
  const ref = doc(db, 'saves', saveId, 'players', uniqueId);
  if (leavesBoards(edit.status)) {
    const batch = writeBatch(db);
    batch.update(ref, { ...edit, updatedAt: serverTimestamp() });
    await removeCards(batch, saveId, uniqueId);
    await batch.commit();
  } else {
    await updateDoc(ref, { ...edit, updatedAt: serverTimestamp() });
  }
  const snap = await getDoc(ref);
  return snap.data() as Player;
}

/**
 * Deletes a player, their attribute history and their cards on the save's boards together, in
 * one batch (FM27-DESIGN sections 2 and 12).
 */
export async function deletePlayer(saveId: string, uniqueId: string): Promise<void> {
  if (!usableId(uniqueId)) throw new Error('That player id cannot be used.');
  const db = firebase().db;
  const batch = writeBatch(db);
  batch.delete(doc(db, 'saves', saveId, 'players', uniqueId));
  batch.delete(doc(db, 'saves', saveId, 'attributeHistory', uniqueId));
  await removeCards(batch, saveId, uniqueId);
  await batch.commit();
}
