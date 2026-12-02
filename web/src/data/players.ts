import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore';
import { firebase } from './firebase';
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
