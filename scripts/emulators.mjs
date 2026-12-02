// Starts the Auth and Firestore emulators with the Emulator UI for local development.
// Data is kept between runs in emulator-data/ (git-ignored). The demo- project id means the
// emulators never talk to a real Firebase project.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

mkdirSync('emulator-data', { recursive: true });

const child = spawn(
  'node scripts/with-jdk.mjs firebase emulators:start --only auth,firestore --project demo-fmassman --import=./emulator-data --export-on-exit',
  { stdio: 'inherit', shell: true },
);
child.on('exit', (code, signal) => process.exit(signal ? 1 : (code ?? 1)));
