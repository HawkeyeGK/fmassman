import { initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';
import { emulatorConfig, productionConfig } from './firebaseConfig';

// The only place the app connects to Firebase. Vite's mode decides the target, not a setting:
// `npm run dev` always talks to the local emulators, so it can never touch live data.

export interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

let services: FirebaseServices | undefined;

export function firebase(): FirebaseServices {
  if (services) return services;

  if (import.meta.env.DEV) {
    const app = initializeApp(emulatorConfig);
    const auth = getAuth(app);
    const db = getFirestore(app);
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    services = { app, auth, db };
  } else {
    if (!productionConfig) {
      throw new Error('The production Firebase config is not set yet (web/src/data/firebaseConfig.ts).');
    }
    const app = initializeApp(productionConfig);
    services = { app, auth: getAuth(app), db: getFirestore(app) };
  }
  return services;
}
