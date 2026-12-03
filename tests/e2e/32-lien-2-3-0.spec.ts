// Porte 6 (H5, #170) : un lien partagé par la 2.3.0 (tests/fixtures/share/lien-2.3.0.txt, produit par la version 2.3.0 elle-même)
// s'ouvre dans la 2.4.0 sans erreur ni changement : même document après lecture, et re-partage stable (D6 : aucune migration).
import {readFileSync} from 'node:fs';
import {expect, openApp, test} from './support.js';

const LIEN = readFileSync(new URL('../fixtures/share/lien-2.3.0.txt', import.meta.url), 'utf8').trim();

test('Lien partagé de la 2.3.0 : ouvert sans changement', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true, hash: '#a=' + LIEN});
  const r = await page.evaluate(async lien => {
    const c = (window as any).__cms, lu = await c.decodeShare(lien), ouvert = JSON.parse(JSON.stringify(c.doc));
    const again = await c.decodeShare((await c.encodeShare()).url.split('#a=')[1]);
    return {lu: JSON.parse(JSON.stringify(lu)), ouvert, again: JSON.parse(JSON.stringify(again)), kind: ouvert.kind};
  }, LIEN);
  expect(r.kind, 'affiche de carte').toBe('map');
  expect(r.ouvert, 'le document ouvert par le lien est celui que la 2.3.0 a encodé').toEqual(r.lu);
  expect(r.again, 'un nouveau partage relit le même document').toEqual(r.lu);
  expect(pageErrors).toEqual([]);
});
