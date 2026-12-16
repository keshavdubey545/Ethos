// Vitest settings: tests run in Node, one file at a time, against one temporary MongoDB
// (tests/globalSetup.js) where every test app gets its own fresh database.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.js"],
    globalSetup: ["tests/globalSetup.js"],
    fileParallelism: false,
    // bcrypt at cost 12 is deliberately slow, so account tests need more than the 5 second default.
    testTimeout: 30_000,
  },
});
