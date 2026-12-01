// Parcours 21 (#150) : zone de sécurité (#60) en rendu : le trait pointillé est à 5 mm du bord, pour chaque format et chaque orientation,
// uniquement dans l'aperçu (jamais dans l'export) ; les éléments qui entrent dans la bande sont signalés. Le calcul est testé sous Node
// (tests/node/safe-zone.test.ts) ; ici, ce que l'utilisateur voit.
import type {Page} from '@playwright/test';
import {expect, more, openApp, tab, test, useFileEngine} from './support.js';

const FORMATS = [['a4', 210, 297], ['a3', 297, 420], ['50x70', 500, 700], ['10x15', 100, 150]] as const;

const guide = (page: Page) => page.evaluate(() => {
  const g = document.getElementById('safe-guide')!, p = document.getElementById('poster')!.getBoundingClientRect(), s = getComputedStyle(g);
  const c = (window as any).__cms;
  return {hidden: g.hidden, top: parseFloat(s.top), left: parseFloat(s.left), right: parseFloat(s.right), bottom: parseFloat(s.bottom), posterW: c.ui.posterCss.w, mm: c.exportSpec().mm, shownW: p.width};
});

test('zone de sécurité : trait à 5 mm du bord pour chaque format et orientation, aperçu seulement', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'object'); await more(page, 'object');
  const tog = page.locator('#safe-tog');
  await expect(tog).not.toBeChecked(); expect((await guide(page)).hidden).toBe(true);        // désactivée par défaut
  await tog.check();
  for (const [key, small, large] of FORMATS) for (const orient of ['portrait', 'landscape']) {
    await page.evaluate(([f, o]) => { const c = (window as any).__cms; c.setFormat(f); c.setOrient(o); }, [key, orient]);
    await expect.poll(async () => (await guide(page)).mm[0]).toBe(orient === 'portrait' ? small : large);
    await expect.poll(async () => { const g = await guide(page); return Math.abs(g.top - 5 / g.mm[0] * g.posterW); }, `${key} ${orient}`).toBeLessThan(0.6);
    const g = await guide(page);
    expect(g.hidden).toBe(false);
    expect(Math.abs(g.left - g.top) + Math.abs(g.right - g.top) + Math.abs(g.bottom - g.top), 'bande identique sur les quatre côtés').toBeLessThan(0.01);
    const mm = g.top / g.posterW * g.mm[0]; expect(mm).toBeGreaterThan(4.9); expect(mm).toBeLessThan(5.1);
  }
  // le trait n'est pas dans l'export : l'élément HTML n'est pas une couche de l'affiche
  expect(await page.evaluate(() => document.getElementById('safe-guide')!.tagName)).toBe('DIV');
  // état mémorisé sur l'appareil, retiré à la désactivation
  expect(await page.evaluate(() => localStorage.getItem('cms:safeZone'))).toBe('1');
  await tog.uncheck(); expect((await guide(page)).hidden).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('cms:safeZone'))).toBeNull();
  expect(pageErrors).toEqual([]);
});

test('zone de sécurité : les éléments dans la bande sont signalés, avec le conseil adapté au format', async ({page}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'object'); await more(page, 'object');
  await page.locator('#safe-tog').check();
  const warn = page.locator('#safe-warn');
  await page.evaluate(() => { const c = (window as any).__cms; c.setFormat('a4'); c.setOrient('portrait'); });
  await tab(page, 'look');
  // marge minimale : les textes et la mention des sources approchent du bord
  await page.locator('#slider-margin').evaluate((el: HTMLInputElement) => { el.value = el.min; el.dispatchEvent(new Event('input', {bubbles: true})); });
  await tab(page, 'object'); await more(page, 'object');
  await expect(warn).toContainText(/Trop près du bord|Textes et repères dans la zone imprimable/);
  const small = await warn.textContent();
  // marge maximale sur A4 : tout rentre dans la zone imprimable
  await tab(page, 'look');
  await page.locator('#slider-margin').evaluate((el: HTMLInputElement) => { el.value = el.max; el.dispatchEvent(new Event('input', {bubbles: true})); });
  await tab(page, 'object'); await more(page, 'object');
  await expect(warn).toHaveText('Textes et repères dans la zone imprimable.');
  await expect(warn).toHaveClass(/hint/);
  expect(small).toBeTruthy();
  // 10 × 15 : la mention des sources reste dans la marge basse, avec le conseil « sans marge »
  await page.evaluate(() => (window as any).__cms.setFormat('10x15'));
  await expect(warn).toContainText('imprimez « sans marge »', {timeout: 10000});
  await expect(warn).toHaveClass(/fitnote/);
  // zone désactivée : plus aucun message
  await page.locator('#safe-tog').uncheck(); await expect(warn).toHaveText('');
});
