// Parcours 47 (#187, lot 8) : ligne de côte dans « Éléments de la carte » : sans trait par défaut ; le curseur trace la rive et change
// l'aperçu ; le double trait n'apparaît qu'avec un trait ; relecture ; annulation.
import {expect, fold, openApp, settled, state, tab, test, useFileEngine} from './support.js';

test('ligne de côte : curseur, double trait, relecture, annulation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look'); await fold(page, 'fold-look-map');
  await settled(page);
  await expect(page.locator('output[for="slider-coast"]')).toHaveText('Sans');
  await expect(page.getByRole('checkbox', {name: /Double trait/})).toHaveCount(0);
  let before = await page.locator('#poster').screenshot();
  await page.locator('input[data-k="style.coast.width"]').fill('2');
  await expect.poll(() => state(page, 'st.style.coast.width')).toBe(2);
  await expect(page.locator('output[for="slider-coast"]')).toHaveText('× 2.0');
  await expect.poll(async () => (await page.locator('#poster').screenshot()).equals(before)).toBe(false);
  await settled(page);

  before = await page.locator('#poster').screenshot();
  await page.getByRole('checkbox', {name: /Double trait/}).check();
  await expect.poll(() => state(page, 'st.style.coast.double')).toBe(true);
  await expect.poll(async () => (await page.locator('#poster').screenshot()).equals(before)).toBe(false);
  await settled(page);

  await tab(page, 'object');
  await expect(page.locator('#changes-list li', {hasText: 'Tracé et mise en page'})).toContainText('ligne de côte × 2.0, double');
  await tab(page, 'look');
  const undo = page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'});
  await undo.click(); await expect.poll(() => state(page, 'st.style.coast.double')).toBe(false);
  await undo.click(); await expect.poll(() => state(page, 'st.style.coast.width')).toBe(0);
  await expect(page.getByRole('checkbox', {name: /Double trait/})).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
