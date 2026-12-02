import { FirebaseError } from 'firebase/app';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { checkAccess } from '../data/access';
import { firebase } from '../data/firebase';

export type Session =
  | { state: 'loading' }
  | { state: 'signedOut' }
  | { state: 'denied'; user: User }
  | { state: 'owner'; user: User }
  | { state: 'error'; message: string };

export function useSession(): Session {
  const [session, setSession] = useState<Session>({ state: 'loading' });

  useEffect(() => {
    let current = true;
    const unsubscribe = onAuthStateChanged(firebase().auth, (user) => {
      if (!user) {
        setSession({ state: 'signedOut' });
        return;
      }
      setSession({ state: 'loading' });
      checkAccess().then(
        (access) => current && setSession({ state: access, user }),
        (e: unknown) => current && setSession({ state: 'error', message: e instanceof Error ? e.message : String(e) }),
      );
    });
    return () => {
      current = false;
      unsubscribe();
    };
  }, []);

  return session;
}

/**
 * Opens Google sign-in in a popup. Returns an error message to show, or null when sign-in
 * succeeded or the owner closed the popup themselves.
 */
export async function signInWithGoogle(): Promise<string | null> {
  try {
    await signInWithPopup(firebase().auth, new GoogleAuthProvider());
    return null;
  } catch (e) {
    const code = e instanceof FirebaseError ? e.code : '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return null;
    if (code === 'auth/popup-blocked') return 'The browser blocked the sign-in popup. Allow popups for this site and try again.';
    return `Sign-in failed${code ? ` (${code})` : ''}.`;
  }
}

export async function signOutOfApp(): Promise<void> {
  await signOut(firebase().auth);
}
