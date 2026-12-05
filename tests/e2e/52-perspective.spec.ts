// Parcours 52 (#187, lot 13) : perspective dans « Éléments de la carte », sous l'orientation : à plat par défaut ; le curseur incline la
// carte et change l'aperçu ; la note n'apparaît qu'en perspective ; relecture ; annulation.
import {expect, fold, openApp, settled, state, tab, test, useFileEngine} from './support.js';

test('perspective : curseur, note, relecture, annulation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look'); await fold(page, 'fold-look-map'); await settled(page);
  await expect(page.locator('output[for="slider-pitch"]')).toHaveText('À plat');
  await expect(page.locator('#pitch-hint')).toHaveCount(0);
  const before = await page.locator('#poster').screenshot();
  await page.locator('input[data-k="places.pitch"]').fill('40');
  await expect.poll(() => state(page, 'st.places.pitch')).toBe(40);
  await expect(page.locator('output[for="slider-pitch"]')).toHaveText('40°');
  await expect(page.locator('#pitch-hint')).toBeVisible();
  await expect.poll(async () => (await page.locator('#poster').screenshot()).equals(before)).toBe(false);
  await settled(page);
  if (process.env.SHOT) await page.locator('#poster').screenshot({path: process.env.SHOT});

  await tab(page, 'object');
  await expect(page.locator('#changes-list li', {hasText: 'Tracé et mise en page'})).toContainText('perspective 40°');
  await tab(page, 'look');
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'}).click();
  await expect.poll(() => state(page, 'st.places.pitch')).toBe(0);
  await expect(page.locator('#pitch-hint')).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
