import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // index.ts solo arranca el servidor; su lógica está en app.ts (testeado).
      exclude: ['src/index.ts'],
      reporter: ['text', 'json-summary'],
    },
  },
});
