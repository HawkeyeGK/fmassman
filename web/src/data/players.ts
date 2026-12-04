import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { firebase } from './firebase';
import { editProblems, type PlayerEdit } from './playerEdits';
import type { Player, PlayerInput } from './types';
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
 * Changes only the edit's fields of a stored player and returns the player as stored. Fails when
 * the player is not stored, so an edit never creates a half-filled player.
 */
export async function updatePlayer(saveId: string, uniqueId: string, edit: PlayerEdit): Promise<Player> {
  const problems = usableId(uniqueId) ? editProblems(edit) : ['that player id cannot be used'];
  if (problems.length > 0) throw new Error(`Player ${uniqueId} was not changed: ${problems.join('; ')}.`);
  const ref = doc(firebase().db, 'saves', saveId, 'players', uniqueId);
  await updateDoc(ref, { ...edit, updatedAt: serverTimestamp() });
  const snap = await getDoc(ref);
  return snap.data() as Player;
}

/** Deletes a player and their attribute history together, in one batch (FM27-DESIGN section 2). */
export async function deletePlayer(saveId: string, uniqueId: string): Promise<void> {
  if (!usableId(uniqueId)) throw new Error('That player id cannot be used.');
  const db = firebase().db;
  const batch = writeBatch(db);
  batch.delete(doc(db, 'saves', saveId, 'players', uniqueId));
  batch.delete(doc(db, 'saves', saveId, 'attributeHistory', uniqueId));
  await batch.commit();
}
