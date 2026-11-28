// Pyramide de tests (#120). Deux projets Vitest :
//   node    : logique pure (core/doc, core/geo, layout, services…), sans navigateur            → tests/node
//   browser : rendu (src/render) dans Chromium réel, empreintes d'image et affiches de référence → tests/browser
// Les parcours de bout en bout sont dans Playwright (playwright.config.ts, tests/e2e), sur dist/.
import {mkdirSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {defineConfig} from 'vitest/config';

const chrome = process.env.CHROME || undefined;   // CI : Google Chrome de l'image (pas de téléchargement) ; sinon Chromium de Playwright

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8', reporter: ['text-summary', 'json-summary'], reportsDirectory: 'coverage',
      include: ['src/core/**/*.ts', 'src/render/**/*.ts'],
      exclude: ['src/**/*.d.ts', 'src/render/worker.ts'],
    },
    projects: [
      {
        test: {
          name: 'node', environment: 'node', include: ['tests/node/**/*.test.ts'], setupFiles: ['tests/node/setup.ts'],
          testTimeout: 20000,
        },
      },
      {
        test: {
          name: 'browser', include: ['tests/browser/**/*.test.ts'], testTimeout: 60000,
          browser: {
            // Régénération des références : UPDATE_REFS=1 npm run test:refs (jamais en CI). Le navigateur envoie l'image, Node l'écrit.
            commands: {
              writeFixture: (_ctx: unknown, file: string, base64: string) => {
                const path = resolve(import.meta.dirname, 'tests/browser', file);
                mkdirSync(dirname(path), {recursive: true}); writeFileSync(path, Buffer.from(base64, 'base64'));
              },
            },
            enabled: true, headless: true, provider: 'playwright', screenshotFailures: false,
            instances: [{browser: 'chromium', launch: {executablePath: chrome, args: ['--no-sandbox']}}],
          },
        },
      },
    ],
  },
});
