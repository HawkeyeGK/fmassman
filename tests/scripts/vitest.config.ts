import { defineConfig } from 'vitest/config';

// Tests for the scripts in scripts/. They need no emulator.
export default defineConfig({
  test: {
    include: ['tests/scripts/**/*.test.ts'],
  },
});
