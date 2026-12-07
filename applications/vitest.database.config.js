import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    pool: "threads",
    environment: "node",
    include: [
      "tests/firestore.rules.test.js",
      "tests/privatestack.rules.test.js",
      "tests/callable.integration.test.js",
    ],
    testTimeout: 30000,
    hookTimeout: 30000,
    fileParallelism: false,
  },
});
