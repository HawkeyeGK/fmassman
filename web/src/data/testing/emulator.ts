import { GoogleAuthProvider, signInWithCredential, signOut } from 'firebase/auth';
import { firebase } from '../firebase';

// Helpers for data tests. They run against the Auth and Firestore emulators started by
// `npm test` (firebase emulators:exec), never against production: firebase() connects to the
// emulators whenever Vite's mode is not production, and the project id is demo-fmassman.

// The owner's address is public by design (owner decision D2, docs/FM27-DESIGN.md section 3).
const OWNER_EMAIL = 'jasonrnash@gmail.com';
const FIRESTORE_EMULATOR = 'http://127.0.0.1:8080';

function guardEmulator(): void {
  if (!import.meta.env.DEV || firebase().app.options.projectId !== 'demo-fmassman') {
    throw new Error('Data tests must run against the emulators (demo-fmassman).');
  }
}

/** Signs in to the Auth emulator with a fake Google account, the owner's by default. */
export async function signInAs(email = OWNER_EMAIL): Promise<void> {
  guardEmulator();
  // The Auth emulator accepts an unsigned JSON id token for Google sign-in.
  const idToken = JSON.stringify({ sub: `test-${email}`, email, email_verified: true });
  await signInWithCredential(firebase().auth, GoogleAuthProvider.credential(idToken));
}

export async function signOutTestUser(): Promise<void> {
  await signOut(firebase().auth);
}

/** Deletes every document in the Firestore emulator. */
export async function clearFirestore(): Promise<void> {
  guardEmulator();
  let res: Response;
  try {
    res = await fetch(`${FIRESTORE_EMULATOR}/emulator/v1/projects/demo-fmassman/databases/(default)/documents`, {
      method: 'DELETE',
    });
  } catch {
    throw new Error('The Firestore emulator is not running. Run data tests with npm test from the repo root.');
  }
  if (!res.ok) throw new Error(`Clearing the Firestore emulator failed (${res.status}).`);
}

/** An in-memory stand-in for localStorage. */
export function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
    items,
  };
}
