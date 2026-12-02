// docs/inventaire-interface.md suit le registre des réglages (#166) : le tableau généré doit être à jour (npm run inventaire).
import {readFileSync} from 'node:fs';
import {expect, test} from 'vitest';
import * as registry from '../../src/content/settings.js';
// @ts-expect-error module du dossier scripts/ (JavaScript)
import {DOC, renderTable, withTable} from '../../scripts/inventaire.mjs';

test('tableau des réglages de l’inventaire à jour (sinon : npm run inventaire)', () => {
  const doc = readFileSync(DOC, 'utf8');
  expect(withTable(doc, renderTable(registry)) === doc, 'docs/inventaire-interface.md : lancer npm run inventaire').toBe(true);
});
