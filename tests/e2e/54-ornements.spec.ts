// Parcours 54 (#187, lot 15) : ornements dans « Effets » : le style de la rose n'apparaît qu'avec la rose ; bordure graduée, cartouche
// ancien et légende des calques changent l'aperçu ; relecture ; annulation.
import {expect, openApp, settled, state, tab, test, useFileEngine} from './support.js';

test('ornements : roses, bordure graduée, cartouche, légende, relecture, annulation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look'); await page.evaluate(() => document.querySelectorAll<HTMLDetailsElement>('#tab-look details').forEach(d => { d.open = true; }));
  await settled(page);
  await expect(page.locator('#compass-style')).toHaveCount(0);
  await page.locator('input[data-k="style.ornaments.compass"]').check(); await settled(page);
  await expect(page.locator('#compass-style')).toBeVisible();
  let before = await page.locator('#poster').screenshot();
  await page.locator('#compass-style [data-v="old"]').click();
  await expect.poll(() => state(page, 'st.style.ornaments.compassStyle')).toBe('old');
  await expect.poll(async () => (await page.locator('#poster').screenshot()).equals(before)).toBe(false);
  for (const k of ['neatline', 'cartouche', 'legend']) {
    await settled(page); before = await page.locator('#poster').screenshot();
    await page.locator(`input[data-k="style.ornaments.${k}"]`).check();
    await expect.poll(() => state(page, `st.style.ornaments.${k}`)).toBe(true);
    await expect.poll(async () => (await page.locator('#poster').screenshot()).equals(before)).toBe(false);
  }
  await expect(page.locator('#orn-hint')).toBeVisible();
  await settled(page);
  await tab(page, 'object');
  const row = page.locator('#changes-list li', {hasText: 'Ornements'});
  for (const t of ['Rose des vents', 'rose ancienne', 'Bordure graduée', 'Cartouche ancien', 'Légende des calques']) await expect(row).toContainText(t);
  await tab(page, 'look');
  const undo = page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'});
  await undo.click(); await expect.poll(() => state(page, 'st.style.ornaments.legend')).toBe(false);
  expect(pageErrors).toEqual([]);
});
