import type { FirebaseOptions } from 'firebase/app';

// The production web config for the fmassman Firebase project. It is public by design (the
// security rules protect the data) and is filled in when the web app is registered in Firebase at
// cutover step 6 (docs/FM27-DESIGN.md section 10). Until then a production build shows an error.
export const productionConfig: FirebaseOptions | null = null;

// Development always uses the emulators under a demo- project id, which cannot reach any real
// Firebase project (docs/FM27-DESIGN.md section 9).
export const emulatorConfig: FirebaseOptions = {
  apiKey: 'demo-api-key',
  authDomain: 'demo-fmassman.firebaseapp.com',
  projectId: 'demo-fmassman',
};
