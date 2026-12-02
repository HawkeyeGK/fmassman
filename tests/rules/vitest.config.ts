import { defineConfig } from 'vitest/config';

// Security-rules tests. They run inside `firebase emulators:exec` (npm run test:rules), which
// starts the Firestore emulator and sets FIRESTORE_EMULATOR_HOST.
export default defineConfig({
  test: {
    include: ['tests/rules/**/*.test.ts'],
    fileParallelism: false,
  },
});
