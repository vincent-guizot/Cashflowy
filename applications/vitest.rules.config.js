import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    pool: "threads",
    environment: "node",
    include: [
      "tests/firestore.rules.test.js",
      "tests/privatestack.rules.test.js",
    ],
    testTimeout: 15000,
    hookTimeout: 30000,
    fileParallelism: false,
  },
});
