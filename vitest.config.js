// Vitest settings: tests run in Node, one file at a time, so temporary databases never collide.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.js"],
    fileParallelism: false,
  },
});
