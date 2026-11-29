import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // index.ts only starts the server; its logic lives in app.ts (tested).
      exclude: ['src/index.ts'],
      reporter: ['text', 'json-summary'],
    },
  },
});
