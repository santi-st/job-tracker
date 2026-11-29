// Config "flat" de ESLint 9: un array de objetos que se aplican en orden.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['coverage/**', 'node_modules/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // Umbral de complejidad ciclomática del proyecto (CLAUDE.md).
      complexity: ['error', 10],
      // Los error handlers de Express necesitan 4 parámetros aunque no usen `next`.
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
);
