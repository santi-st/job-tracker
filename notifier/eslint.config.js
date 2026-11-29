// ESLint 9 "flat" config: an array of objects applied in order.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['coverage/**', 'node_modules/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // The project's cyclomatic complexity threshold (CLAUDE.md).
      complexity: ['error', 10],
      // Express error handlers need 4 parameters even if they don't use `next`.
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
);
