// Vitest settings: tests run in Node, one file at a time, so temporary databases never collide.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.js"],
    fileParallelism: false,
    // bcrypt at cost 12 is deliberately slow, so account tests need more than the 5 second default.
    testTimeout: 30_000,
  },
});
