// Parcours 55 (#187, lot 16) : « Ville la nuit » dans les effets : l'aperçu passe à la nuit, la note n'apparaît qu'avec l'effet ;
// relecture ; annulation.
import {expect, openApp, settled, state, tab, test, useFileEngine} from './support.js';

test('ville la nuit : aperçu, note, relecture, annulation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look'); await page.evaluate(() => document.querySelectorAll<HTMLDetailsElement>('#tab-look details').forEach(d => { d.open = true; }));
  await settled(page);
  await expect(page.locator('#night-hint')).toHaveCount(0);
  const before = await page.locator('#poster').screenshot();
  await page.locator('input[data-k="style.effects.night"]').check();
  await expect.poll(() => state(page, 'st.style.effects.night')).toBe(true);
  await expect(page.locator('#night-hint')).toBeVisible();
  await expect.poll(async () => (await page.locator('#poster').screenshot()).equals(before)).toBe(false);
  await settled(page);
  await tab(page, 'object');
  await expect(page.locator('#changes-list li', {hasText: 'Effets'})).toContainText('Ville la nuit');
  await tab(page, 'look');
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'}).click();
  await expect.poll(() => state(page, 'st.style.effects.night')).toBe(false);
  await expect(page.locator('#night-hint')).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
