import type { FirebaseOptions } from 'firebase/app';

// The production web config for the fmassman Firebase project. It is public by design (the
// security rules protect the data). It comes from the FMAssman web app registered in the Firebase
// console at cutover step 6 (docs/FM27-DESIGN.md section 10).
export const productionConfig: FirebaseOptions | null = {
  apiKey: "AIzaSyC1V7od2N0zOlXtrB33Q7mMuROB6YHuToY",
  authDomain: "fmassman.firebaseapp.com",
  projectId: "fmassman",
  storageBucket: "fmassman.firebasestorage.app",
  messagingSenderId: "771601982699",
  appId: "1:771601982699:web:3de5878c640209f619caae"
};

// Development always uses the emulators under a demo- project id, which cannot reach any real
// Firebase project (docs/FM27-DESIGN.md section 9).
export const emulatorConfig: FirebaseOptions = {
  apiKey: 'demo-api-key',
  authDomain: 'demo-fmassman.firebaseapp.com',
  projectId: 'demo-fmassman',
};
