// Parcours 50 (#187, lot 11) : noms sur la carte dans « Éléments de la carte », avec la ville de test nommée : coupés par défaut ; chaque
// genre de noms change l'aperçu ; la taille n'apparaît qu'avec des noms ; relecture ; annulation.
import {expect, fold, openApp, OSM, settled, state, tab, test} from './support.js';
import {nameOsm} from '../fixtures/named-osm.js';

test('noms sur la carte : quartiers, eau, rues, taille, relecture, annulation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await page.evaluate(osm => { const c = (window as any).__cms; c.setEngine('file', true); c.importText(osm, 'osm.json'); }, nameOsm(OSM));
  await page.waitForFunction(() => !!(window as any).__cms.osmData, null, {timeout: 10000});
  await tab(page, 'look'); await fold(page, 'fold-look-map'); await settled(page);
  await expect(page.locator('#slider-map-labels')).toHaveCount(0);
  for (const [name, k] of [[/Quartiers/, 'quarters'], [/Cours d'eau/, 'water'], [/Grandes rues/, 'streets']] as const) {
    const before = await page.locator('#poster').screenshot();
    await page.getByRole('checkbox', {name}).check();
    await expect.poll(() => state(page, `st.style.mapLabels.${k}`)).toBe(true);
    await expect.poll(async () => (await page.locator('#poster').screenshot()).equals(before)).toBe(false);
    await settled(page);
  }
  await expect(page.locator('#slider-map-labels')).toBeVisible();
  await page.locator('input[data-k="style.mapLabels.size"]').fill('1.5');
  await expect.poll(() => state(page, 'st.style.mapLabels.size')).toBe(1.5);
  await settled(page);

  await tab(page, 'object');
  await expect(page.locator('#changes-list li', {hasText: 'Tracé et mise en page'})).toContainText('noms : lieux, eau, rues × 1.50');
  await tab(page, 'look');
  const undo = page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'});
  await undo.click(); await expect.poll(() => state(page, 'st.style.mapLabels.size')).toBe(1);
  await undo.click(); await expect.poll(() => state(page, 'st.style.mapLabels.streets')).toBe(false);
  expect(pageErrors).toEqual([]);
});
