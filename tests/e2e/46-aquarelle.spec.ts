// Parcours 46 (#187, lot 7) : aquarelle dans « Effets » : l'effet change l'aperçu ; une note signale l'effet sans objet quand ni l'eau ni
// les parcs ne sont en aplat, et son correctif le rend utile ; relecture ; annulation.
import {expect, fold, more, openApp, settled, state, tab, test, useFileEngine} from './support.js';

test('aquarelle : aperçu, note et correctif, relecture, annulation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look'); await more(page, 'look'); await fold(page, 'fold-more-fx');
  await settled(page);
  const before = await page.locator('#poster').screenshot();
  await page.getByRole('checkbox', {name: /Aquarelle/}).check();
  await expect.poll(() => state(page, 'st.style.effects.watercolor')).toBe(true);
  await expect.poll(async () => (await page.locator('#poster').screenshot()).equals(before)).toBe(false);
  await settled(page);

  await page.getByRole('checkbox', {name: /Eau en contour/}).check(); await settled(page);
  await fold(page, 'fold-more-layers');
  await page.getByRole('checkbox', {name: 'Afficher les parcs et espaces verts'}).uncheck(); await settled(page);
  const note = page.locator('#fold-more-fx .depnote', {hasText: "l'aquarelle peint l'eau et les parcs en aplat"});
  await expect(note).toBeVisible();
  await note.getByRole('button', {name: "Peindre l'eau en aplat"}).click();
  await expect.poll(() => state(page, 'st.style.effects.waterOutline')).toBe(false);
  await expect(note).toHaveCount(0);
  await settled(page);

  await tab(page, 'object');
  await expect(page.locator('#changes-list li', {hasText: 'Effets de tracé'})).toContainText('Aquarelle');
  await tab(page, 'look');
  const undo = page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'});
  await undo.click(); await expect.poll(() => state(page, 'st.style.effects.waterOutline')).toBe(true);
  await undo.click(); await expect.poll(() => state(page, 'st.style.layers.parks')).toBe(true);
  await undo.click(); await expect.poll(() => state(page, 'st.style.effects.waterOutline')).toBe(false);
  await undo.click(); await expect.poll(() => state(page, 'st.style.effects.watercolor')).toBe(false);
  expect(pageErrors).toEqual([]);
});
