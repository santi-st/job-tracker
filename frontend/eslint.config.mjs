// ESLint 9+ "flat" config: an array of objects applied in order (later ones win).
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // The project's cyclomatic complexity threshold (CLAUDE.md).
      complexity: ["error", 10],
      // A leading underscore marks a parameter that's there for the signature only.
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
    },
  },
  {
    // MUI is wrapped in src/components/ (ADR 0006): features and pages use our components,
    // so the theme and defaults are decided in one place and MUI could be swapped there.
    files: ["src/**"],
    ignores: ["src/components/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@mui/*", "@emotion/*"],
              message: "Use (or add) a wrapper in src/components/ instead (ADR 0006).",
            },
          ],
        },
      ],
    },
  },
  // Last on purpose: turns off every style rule that would fight Prettier.
  // ESLint finds bugs; Prettier decides the formatting.
  prettier,
  globalIgnores([".next/**", "out/**", "build/**", "coverage/**", "next-env.d.ts"]),
]);

export default eslintConfig;
