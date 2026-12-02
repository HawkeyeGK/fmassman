import { FirebaseError } from 'firebase/app';
import { doc, getDoc } from 'firebase/firestore';
import { firebase } from './firebase';

// Whether the signed-in account may use the app. The security rules decide; this asks them by
// reading the one document every page needs. One read per sign-in.
export type Access = 'owner' | 'denied';

export async function checkAccess(): Promise<Access> {
  try {
    await getDoc(doc(firebase().db, 'config', 'roles'));
    return 'owner';
  } catch (e) {
    if (e instanceof FirebaseError && e.code === 'permission-denied') return 'denied';
    throw e;
  }
}
