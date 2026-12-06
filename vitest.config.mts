import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    // Fuseau fixe pour des tests de dates reproductibles (heure d'été incluse).
    env: { TZ: "Europe/Paris" },
  },
});
