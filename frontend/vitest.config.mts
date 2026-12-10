import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // tsconfigPaths: understands the `@/...` imports. react: compiles JSX.
  plugins: [tsconfigPaths(), react()],
  resolve: {
    alias: { "server-only": fileURLToPath(new URL("./test/server-only.ts", import.meta.url)) },
  },
  test: {
    // A simulated browser DOM, so components can render without a real browser.
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    coverage: {
      // Where the logic lives. Pages (app/) only compose: they're covered by
      // end-to-end checks, not unit tests (Vitest can't render async Server Components).
      include: ["src/components/**", "src/features/**", "src/lib/**"],
    },
  },
});
