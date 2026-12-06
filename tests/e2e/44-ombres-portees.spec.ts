// Parcours 44 (#187, lot 5) : ombres portées des bâtiments dans « Effets » : l'effet change l'aperçu et déplie direction et longueur ;
// la direction se lit en clair ; une note signale l'effet sans objet quand les bâtiments sont masqués ; relecture ; annulation.
import {expect, fold, more, openApp, settled, state, tab, test, useFileEngine} from './support.js';

test('ombres portées : effet, direction, longueur, note, relecture, annulation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look'); await more(page, 'look'); await fold(page, 'fold-more-fx');
  await settled(page);
  await expect(page.locator('#slider-shadow-dir')).toHaveCount(0);
  const before = await page.locator('#poster').screenshot();
  await page.getByRole('checkbox', {name: /Ombres portées des bâtiments/}).check();
  await expect.poll(() => state(page, 'st.style.effects.shadows')).toBe(true);
  await expect.poll(async () => (await page.locator('#poster').screenshot()).equals(before)).toBe(false);
  await expect(page.locator('output[for="slider-shadow-dir"]')).toHaveText('vers le sud-est');
  await settled(page);

  await page.locator('input[data-k="style.shadow.dir"]').fill('270');
  await expect.poll(() => state(page, 'st.style.shadow.dir')).toBe(270);
  await expect(page.locator('output[for="slider-shadow-dir"]')).toHaveText("vers l'ouest");
  await settled(page);
  await page.locator('input[data-k="style.shadow.length"]').fill('2');
  await expect.poll(() => state(page, 'st.style.shadow.length')).toBe(2);
  await settled(page);

  await fold(page, 'fold-look-layers');
  await page.getByRole('checkbox', {name: 'Afficher les bâtiments'}).uncheck();
  await settled(page);
  const note = page.locator('#fold-more-fx .depnote', {hasText: 'Sans effet'}).filter({has: page.getByRole('button', {name: 'Afficher les bâtiments'})});
  await expect(note.first()).toBeVisible();
  await note.first().getByRole('button', {name: 'Afficher les bâtiments'}).click();
  await expect.poll(() => state(page, 'st.style.layers.buildings')).toBe(true);
  await settled(page);

  await tab(page, 'object');
  await expect(page.locator('#changes-list li', {hasText: 'Effets de tracé'})).toContainText("ombres vers l'ouest, × 2.00");
  await tab(page, 'look');
  const undo = page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'});
  await undo.click(); await expect.poll(() => state(page, 'st.style.layers.buildings')).toBe(false);
  await undo.click(); await expect.poll(() => state(page, 'st.style.layers.buildings')).toBe(true);
  await undo.click(); await expect.poll(() => state(page, 'st.style.shadow.length')).toBe(1);
  expect(pageErrors).toEqual([]);
});
