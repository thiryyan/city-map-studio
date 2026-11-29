// Pyramide de tests (#120). Deux projets Vitest :
//   node    : logique pure (core/doc, core/geo, layout, services…), sans navigateur            → tests/node
//   browser : rendu (src/render) dans Chromium réel, empreintes d'image et affiches de référence → tests/browser
// Les parcours de bout en bout sont dans Playwright (playwright.config.ts, tests/e2e), sur dist/.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {defineConfig} from 'vitest/config';

/** Sous Node, l'interface, la vue et le moteur cartographique (qui exigent un DOM) sont remplacés par des modules vides : leurs
 *  exports valent undefined, comme lorsque ces fichiers n'étaient pas encore chargés. Les fonctions pures de features/, core/ et
 *  render/ s'exécutent pour de bon ; ce qui touche au DOM se teste en navigateur (tests/browser, tests/e2e). */
const DOM_LAYERS = /[\\/]src[\\/](ui|view|app|map)[\\/][^\\/]+\.ts$/;
const stubDomLayers = {
  name: 'stub-dom-layers', enforce: 'pre' as const,
  load(id: string) {
    if (!DOM_LAYERS.test(id) || /maplibre-loader\.ts$|ui[\\/]illustration\.ts$/.test(id)) return null;   // sauf le chargeur MapLibre et les fonctions pures de l'illustration (CMS.illus)
    const names = [...readFileSync(id, 'utf8').matchAll(/^export \{([^}]*)\};?$/gm)].flatMap(m => m[1].split(',').map(n => n.trim().split(/\s+as\s+/).pop()!).filter(Boolean));
    return names.length ? `export const ${[...new Set(names)].map(n => `${n} = undefined`).join(', ')};` : 'export {};';
  },
};

const chrome = process.env.CHROME || undefined;   // par défaut : Chromium de Playwright (celui de l'image Docker en CI) ; CHROME : autre navigateur, pour essai local seulement

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8', reporter: ['text-summary', 'json-summary'], reportsDirectory: 'coverage',
      include: ['src/core/**/*.ts', 'src/render/**/*.ts'],
      exclude: ['src/**/*.d.ts', 'src/render/worker.ts'],
      // Critère de fusion du lot 3 (#120) : au moins 80 % des lignes de core et de render, chacun
      thresholds: {'src/core/**': {lines: 80}, 'src/render/**': {lines: 80}},
    },
    projects: [
      {
        plugins: [stubDomLayers],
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
