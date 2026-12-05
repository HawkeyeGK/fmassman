import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    // Vitest blanks stylesheets by default; DataTable.css.test.ts reads this one as text.
    css: { include: [/DataTable\.module\.css/] },
    // Data tests share one emulator database and clear it before each test, so files run one at a time.
    fileParallelism: false,
  },
});
