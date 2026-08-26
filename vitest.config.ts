import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Mirrors the `@/*` path in tsconfig.json. Without it, anything importing through
    // the alias was simply untestable — which is why the schema, query and action
    // modules had no coverage until now.
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
      // See tests/setup/server-only-stub.ts — these tests are the server.
      "server-only": fileURLToPath(new URL("./tests/setup/server-only-stub.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/setup/global.ts"],
    // The DB suite talks to a real Postgres and must not interleave with itself.
    fileParallelism: false,
    testTimeout: 30_000,
  },
});
