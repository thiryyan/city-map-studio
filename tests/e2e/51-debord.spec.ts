// Parcours 51 (#187, lot 12) : débord du cadre dans « Éléments de la carte » : l'eau qui déborde change l'aperçu ; la portée n'apparaît
// qu'avec le débord ; le repère qui dépasse ; relecture ; annulation.
import {expect, fold, openApp, settled, state, tab, test, useFileEngine} from './support.js';

test('débord du cadre : eau, portée, repère, relecture, annulation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look'); await fold(page, 'fold-look-map'); await settled(page);
  await expect(page.locator('#slider-overflow')).toHaveCount(0);
  const before = await page.locator('#poster').screenshot();
  await page.getByRole('checkbox', {name: /L'eau déborde/}).check();
  await expect.poll(() => state(page, 'st.style.overflow.water')).toBe(true);
  await expect.poll(async () => (await page.locator('#poster').screenshot()).equals(before)).toBe(false);
  await expect(page.locator('#slider-overflow')).toBeVisible();
  await page.locator('input[data-k="style.overflow.reach"]').fill('12');
  await expect.poll(() => state(page, 'st.style.overflow.reach')).toBe(12);
  await settled(page);
  await page.getByRole('checkbox', {name: /Le repère dépasse/}).check();
  await expect.poll(() => state(page, 'st.style.overflow.marker')).toBe(true);
  await settled(page);

  await tab(page, 'object');
  const row = page.locator('#changes-list li', {hasText: 'Tracé et mise en page'});
  await expect(row).toContainText('eau qui déborde (12 %)'); await expect(row).toContainText('repère qui dépasse');
  await tab(page, 'look');
  const undo = page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'});
  await undo.click(); await expect.poll(() => state(page, 'st.style.overflow.marker')).toBe(false);
  await undo.click(); await expect.poll(() => state(page, 'st.style.overflow.reach')).toBe(8);
  // la case et le curseur qui la suit forment une ou deux étapes selon le délai entre les deux : une seconde annulation au besoin
  if (await state(page, 'st.style.overflow.water')) await undo.click();
  await expect.poll(() => state(page, 'st.style.overflow.water')).toBe(false);
  await expect(page.locator('#slider-overflow')).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
