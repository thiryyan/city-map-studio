// Parcours 48 (#187, lot 9) : ordre des calques dans « Calques » : flèches (le focus suit), glisser-déposer, aperçu changé, retour à
// l'ordre d'origine, relecture, annulation.
import {expect, fold, more, openApp, settled, state, tab, test, useFileEngine} from './support.js';

test('ordre des calques : flèches, glisser-déposer, relecture, annulation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look'); await more(page, 'look'); await fold(page, 'fold-more-layers');
  await settled(page);
  const list = page.locator('#layer-order li .name');
  await expect(list).toHaveText(['Rues', 'Voies ferrées', 'Bâtiments', 'Eau', 'Parcs et nature']);
  await expect(page.getByRole('button', {name: 'Monter « Rues »'})).toBeDisabled();
  await expect(page.locator('#layer-order-reset')).toHaveCount(0);

  const before = await page.locator('#poster').screenshot();
  const up = page.getByRole('button', {name: 'Monter « Bâtiments »'});
  await up.click(); await up.click();
  await expect.poll(() => state(page, 'st.style.layerOrder')).toEqual(['parks', 'water', 'rail', 'roads', 'buildings']);
  await expect(list).toHaveText(['Bâtiments', 'Rues', 'Voies ferrées', 'Eau', 'Parcs et nature']);
  await expect(page.getByRole('button', {name: 'Descendre « Bâtiments »'})).toBeFocused();   // en haut : le focus passe à l'autre flèche
  await expect.poll(async () => (await page.locator('#poster').screenshot()).equals(before)).toBe(false);
  await settled(page);

  await page.locator('#layer-order li[data-layer="water"]').dragTo(page.locator('#layer-order li[data-layer="buildings"]'));
  await expect.poll(() => state(page, 'st.style.layerOrder')).toEqual(['parks', 'rail', 'roads', 'buildings', 'water']);
  await expect(list.first()).toHaveText('Eau');
  await settled(page);

  await tab(page, 'object');
  await expect(page.locator('#changes-list li', {hasText: 'Calques'})).toContainText('ordre : eau › bâtiments › rues › voies ferrées › parcs et nature');
  await tab(page, 'look');
  const undo = page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'});
  await undo.click(); await expect.poll(() => state(page, 'st.style.layerOrder')).toEqual(['parks', 'water', 'rail', 'roads', 'buildings']);
  await page.locator('#layer-order-reset').click();
  await expect.poll(() => state(page, 'st.style.layerOrder')).toEqual(['parks', 'water', 'buildings', 'rail', 'roads']);
  await expect(page.locator('#layer-order-reset')).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
