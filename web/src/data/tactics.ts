import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { firebase } from './firebase';
import { describeProblems } from './roleConfig';
import { tacticsProblems } from './tacticConfig';
import type { Tactic } from './types';

// The tactics, shared by every save, in the one document config/tactics (docs/FM27-DESIGN.md
// section 2). Pages get them from the store, which calls loadTactics once per session. Every
// change rewrites the whole document, so the last write wins if two tabs edit at once, as with
// roles. Nothing is stored until the first tactic is created.

function tacticsDoc() {
  return doc(firebase().db, 'config', 'tactics');
}

/** The stored tactics, with one read; an empty list when nothing is stored. */
export async function loadTactics(): Promise<Tactic[]> {
  const snap = await getDoc(tacticsDoc());
  if (!snap.exists()) return [];
  const tactics: unknown = snap.get('tactics');
  const problems = tacticsProblems(tactics);
  if (problems.length > 0) throw new Error(`The stored tactics are not valid: ${describeProblems(problems)}.`);
  return tactics as Tactic[];
}

/** Writes every tactic in one write, replacing what is stored. */
export async function saveTactics(tactics: readonly Tactic[]): Promise<void> {
  const problems = tacticsProblems(tactics);
  if (problems.length > 0) throw new Error(`Tactics were not saved: ${describeProblems(problems)}.`);
  await setDoc(tacticsDoc(), { tactics, updatedAt: serverTimestamp() });
}
