import { defineConfig } from "vitest/config";
import path from "path";

/**
 * Database integration tests (`*.db.test.ts`). Each file boots its own
 * throwaway embedded Postgres cluster (see lib/db-test/harness.ts). Run with
 * `npm run test:db`. The default suite (vitest.config.ts) excludes these files.
 */
export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    include: ["**/*.db.test.ts"],
    exclude: ["**/node_modules/**", "**/.next/**"],
    // Cluster start-up, migrations and concurrency tests are slow.
    testTimeout: 120_000,
    hookTimeout: 240_000,
    // One file at a time: each file owns a cluster, and that keeps CPU/disk load predictable.
    fileParallelism: false,
    pool: "forks",
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./"),
      "server-only": path.resolve(__dirname, "./vitest.server-only-stub.ts"),
    },
  },
});
