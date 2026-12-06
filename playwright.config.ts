import { defineConfig, devices } from "@playwright/test";

/**
 * Tests de parcours sur la version finale (dossier out/), en taille mobile et ordinateur.
 * Prérequis : `npm run build` puis `npx playwright install chromium` (une seule fois).
 */
const executablePath = process.env.PLAYWRIGHT_CHROME || undefined;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:4173",
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    launchOptions: { executablePath },
  },
  projects: [
    {
      name: "mobile",
      use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
    },
    { name: "ordinateur", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: "node scripts/serve.mjs",
    url: "http://localhost:4173",
    reuseExistingServer: !process.env.CI,
  },
});
