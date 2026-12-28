import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const alias = { "@": fileURLToPath(new URL("./src", import.meta.url)) };
export default defineConfig({
  test: {
    maxWorkers: 2,
    projects: [
      { resolve: { alias }, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      { resolve: { alias }, test: { name: "integration", include: ["tests/integration/**/*.test.ts"], globalSetup: ["tests/global-setup.ts"], isolate: false, testTimeout: 20_000, hookTimeout: 40_000 } },
    ],
  },
});
