import { addDoc, collection, doc, getDoc, getDocs, serverTimestamp, updateDoc } from 'firebase/firestore';
import { firebase } from './firebase';
import type { Save, SaveWithId } from './types';

// Saves are created and renamed in the app. Deleting one is a reviewed data change, never a
// button (docs/BUSINESS-RULES.md section 2), so there is no delete here.

/** The trimmed name, or null when nothing is left to use as a name. */
export function normalizeSaveName(raw: string): string | null {
  const name = raw.trim();
  return name === '' ? null : name;
}

function requireName(raw: string): string {
  const name = normalizeSaveName(raw);
  if (name === null) throw new Error('A save needs a name.');
  return name;
}

/** Every save, oldest first. One read per save. */
export async function listSaves(): Promise<SaveWithId[]> {
  const snap = await getDocs(collection(firebase().db, 'saves'));
  const saves = snap.docs.map((d) => ({ ...(d.data() as Save), id: d.id }));
  // A save written outside the app might lack createdAt; it sorts first rather than breaking the list.
  return saves.sort((a, b) => (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0));
}

/** One save as stored. One read. */
export async function loadSave(saveId: string): Promise<SaveWithId> {
  const snap = await getDoc(doc(firebase().db, 'saves', saveId));
  if (!snap.exists()) throw new Error('That save does not exist.');
  return { ...(snap.data() as Save), id: saveId };
}

/** Creates a save and returns it as stored, with the server's createdAt. */
export async function createSave(rawName: string): Promise<SaveWithId> {
  const name = requireName(rawName);
  const ref = await addDoc(collection(firebase().db, 'saves'), { name, createdAt: serverTimestamp() });
  const snap = await getDoc(ref);
  return { ...(snap.data() as Save), id: ref.id };
}

export async function renameSave(saveId: string, rawName: string): Promise<string> {
  const name = requireName(rawName);
  await updateDoc(doc(firebase().db, 'saves', saveId), { name });
  return name;
}
