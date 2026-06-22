import { defineConfig } from "vitest/config";
import * as path from "path";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
  resolve: {
    alias: {
      obsidian: path.resolve(__dirname, "./tests/__mocks__/obsidian.ts"),
    },
  },
});
