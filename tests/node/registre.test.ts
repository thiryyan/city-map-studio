// Produits du registre des réglages (#166) : l'index du démarrage et le tableau de docs/inventaire-interface.md doivent être à jour
// (sinon : npm run registre).
import {readFileSync} from 'node:fs';
import {expect, test} from 'vitest';
import * as registry from '../../src/content/settings.js';
// @ts-expect-error module du dossier scripts/ (JavaScript)
import {DOC, INDEX, renderIndex, renderTable, withTable} from '../../scripts/registre.mjs';

test('index du démarrage (src/content/settings-index.ts) à jour', () => {
  expect(readFileSync(INDEX, 'utf8') === renderIndex(registry), `${INDEX} : lancer npm run registre`).toBe(true);
});
test('tableau des réglages de l’inventaire à jour', () => {
  const doc = readFileSync(DOC, 'utf8');
  expect(withTable(doc, renderTable(registry)) === doc, `${DOC} : lancer npm run registre`).toBe(true);
});
