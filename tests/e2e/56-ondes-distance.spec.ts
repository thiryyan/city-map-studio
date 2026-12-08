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
  await page.evaluate(() => { for (const id of ['#fold-rings-labels', '#fold-rings-style']) { const d = document.querySelector<HTMLDetailsElement>(id); if (d) d.open = true; } });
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

test('ondes de distance : espacement, étiquettes et style', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'place'); await page.evaluate(() => { const d = document.querySelector<HTMLDetailsElement>('#fold-rings'); if (d) d.open = true; });
  await page.locator('input[data-k="style.rings.on"]').check();
  await expect.poll(() => state(page, 'st.style.rings.on')).toBe(true);
  await page.evaluate(() => { for (const id of ['#fold-rings-labels', '#fold-rings-style']) { const d = document.querySelector<HTMLDetailsElement>(id); if (d) d.open = true; } });
  await settled(page);
  const mode = page.locator('#rings-mode');
  const before = await page.locator('#poster').screenshot();
  // pas fixe : le choix du pas apparaît, l'aperçu change
  await mode.getByRole('button', {name: 'Pas fixe'}).click();
  await expect.poll(() => state(page, 'st.style.rings.mode')).toBe('fixed');
  await expect(page.locator('#rings-step')).toBeVisible();
  await page.locator('#rings-step').getByRole('button', {name: '250 m'}).click();
  await expect.poll(() => state(page, 'st.style.rings.step')).toBe(250);
  await expect.poll(async () => (await page.locator('#poster').screenshot()).equals(before)).toBe(false);
  // progressif, puis temps de marche
  await mode.getByRole('button', {name: /Progressif/}).click();
  await expect(page.locator('#rings-start')).toBeVisible(); await expect(page.locator('#rings-step')).toHaveCount(0);
  await mode.getByRole('button', {name: 'Temps de marche'}).click();
  await expect(page.locator('#rings-walk')).toBeVisible(); await expect(page.locator('#rings-hint')).toContainText('5 km/h');
  await page.locator('#rings-walk').getByRole('button', {name: '10 min'}).click();
  await expect.poll(() => state(page, 'st.style.rings.walk')).toBe(10);
  // personnalisé : saisie des distances, le nombre d'ondes disparaît
  await mode.getByRole('button', {name: 'Personnalisé'}).click();
  await expect(page.locator('#slider-rings')).toHaveCount(0);
  await page.locator('#rings-dists').fill('2 km 300 m 800 m');
  await page.locator('#rings-dists').press('Enter');
  await expect.poll(() => state(page, 'st.style.rings.dists')).toEqual([300, 800, 2000]);
  await expect(page.locator('#rings-dists')).toHaveValue('300 m, 800 m, 2 km');
  await page.locator('#rings-dists').fill('rien de valable'); await page.locator('#rings-dists').press('Enter');
  await expect(page.locator('#rings-dists')).toHaveValue('300 m, 800 m, 2 km');
  await tab(page, 'object');
  await expect(page.locator('#changes-list li', {hasText: 'Repère'})).toContainText('3 ondes de distance');
  await tab(page, 'place');
  // étiquettes : angle libre, puis style
  await page.locator('#rings-lblpos').getByRole('button', {name: 'Angle libre'}).click();
  await expect(page.locator('#slider-rings-angle')).toBeVisible();
  await page.locator('#rings-lblpos').getByRole('button', {name: /arc/}).click();
  await expect(page.locator('#slider-rings-angle')).toHaveCount(0);
  await page.locator('#rings-color').getByRole('button', {name: 'Eau'}).click();
  await expect.poll(() => state(page, 'st.style.rings.color')).toBe('water');
  await expect(page.locator('#rings-ink')).toHaveCount(0);
  await page.locator('#rings-color').getByRole('button', {name: 'Personnalisée'}).click();
  await expect(page.locator('#rings-ink')).toBeVisible();
  await page.locator('#rings-ink').fill('#00aa44');
  await expect.poll(() => state(page, 'st.style.rings.ink')).toBe('#00aa44');
  await page.locator('#rings-fill').getByRole('button', {name: 'Anneaux alternés'}).click();
  await expect.poll(() => state(page, 'st.style.rings.fill')).toBe('alt');
  await page.locator('#rings-fade').getByRole('button', {name: 'Constant'}).click();
  await expect.poll(() => state(page, 'st.style.rings.fade')).toBe('flat');
  expect(pageErrors).toEqual([]);
});
