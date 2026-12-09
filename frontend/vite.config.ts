import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Dev: same-origin /api -> gateway (no CORS needed). Docker: nginx does the same.
    proxy: { '/api': 'http://localhost:8080' },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json-summary'],
      include: ['src/**/*.{ts,tsx}'],
      // Floors, not targets: just under the measured values (9 Dec 2026: lines 95.5%, branches 89.7%,
      // functions 86.1%). CI fails if coverage drops.
      // Raise them in the same PR when tests are added; never lower them. See docs/testing.md.
      thresholds: { lines: 95, statements: 95, branches: 89, functions: 86 },
    },
  },
});
