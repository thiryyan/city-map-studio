// Parcours de bout en bout (#120) : dix parcours mobiles sur le site publié (dist/), en émulation de l'« Appareil S2x »
// (412 × 892, densité 3,5, tactile). Le réseau est coupé hors du site (tests/e2e/support.ts) : aucun service tiers.
// Chromium de Playwright (CI : celui de l'image Docker mcr.microsoft.com/playwright, même version) ; CHROME : autre navigateur, essai local.
import {defineConfig} from '@playwright/test';

const PORT = Number(process.env.PORT || 4173);
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  expect: {timeout: 10_000},
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 3 : undefined,   // 4 vCPU sur un exécuteur public ; 3 workers : le job e2e reste sous 3 min (#150) sans saturer le processeur des tests de temps
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  outputDir: 'test-results',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    viewport: {width: 412, height: 892}, deviceScaleFactor: 3.5, isMobile: true, hasTouch: true,
    locale: 'fr-FR', timezoneId: 'Europe/Paris',
    trace: 'off', screenshot: 'only-on-failure',
    launchOptions: {executablePath: process.env.CHROME || undefined, args: ['--no-sandbox']},
  },
  webServer: {command: `node scripts/serve.mjs dist ${PORT}`, url: `http://127.0.0.1:${PORT}/index.html`, reuseExistingServer: !process.env.CI},
});
