// Parcours 56 (#187, lot 17) : « Ondes de distance » sous le style du repère : l'aperçu change, les réglages (nombre, distances,
// pointillés) n'apparaissent qu'avec les ondes ; relecture ; annulation.
import {expect, openApp, settled, state, tab, test, useFileEngine} from './support.js';

test('ondes de distance : aperçu, réglages, relecture, annulation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'place'); await page.evaluate(() => { const d = document.querySelector<HTMLDetailsElement>('#fold-rings'); if (d) d.open = true; });
  await settled(page);
  await expect(page.locator('#slider-rings')).toHaveCount(0);
  const before = await page.locator('#poster').screenshot();
  await page.locator('input[data-k="style.rings.on"]').check();
  await expect.poll(() => state(page, 'st.style.rings.on')).toBe(true);
  await expect(page.locator('#slider-rings')).toBeVisible(); await expect(page.locator('#rings-hint')).toBeVisible();
  await expect.poll(async () => (await page.locator('#poster').screenshot()).equals(before)).toBe(false);
  await page.locator('input[data-k="style.rings.dash"]').check();
  await expect.poll(() => state(page, 'st.style.rings.dash')).toBe(true);
  await settled(page);
  await tab(page, 'object');
  await expect(page.locator('#changes-list li', {hasText: 'Repère'})).toContainText('3 ondes de distance');
  await tab(page, 'place');
  const undo = page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'});
  await undo.click(); if (await state(page, 'st.style.rings.on')) await undo.click();   // deux réglages : fusionnés ou non selon le délai
  await expect.poll(() => state(page, 'st.style.rings.on')).toBe(false);
  await expect(page.locator('#slider-rings')).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
