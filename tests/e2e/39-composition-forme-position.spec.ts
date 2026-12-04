// Parcours 39 (#182) : composition Carte + illustration : formes (carré, rectangle), taille, position libre, jonction, échange carte ↔ illustration.
import {expect, openApp, tab, test, useFileEngine} from './support.js';

const png = (page: import('@playwright/test').Page) => page.evaluate(async () => {
  const c = document.createElement('canvas'); c.width = 600; c.height = 800; const x = c.getContext('2d')!;
  x.fillStyle = '#7FB2D6'; x.fillRect(0, 0, 600, 800); x.fillStyle = '#8E3B2E'; x.beginPath(); x.arc(300, 400, 150, 0, 7); x.fill();
  const b: Blob = await new Promise(r => c.toBlob(b => r(b!), 'image/png')); return [...new Uint8Array(await b.arrayBuffer())];
});
const st = <T,>(page: import('@playwright/test').Page, e: string) => page.evaluate(`(()=>{ const st=__cms.doc; return ${e}; })()`) as Promise<T>;

test('composition : forme, taille, position, jonction et échange des rôles', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await page.getByRole('group', {name: "Type d'affiche"}).getByRole('button', {name: 'Carte + illus.', exact: true}).click();
  await tab(page, 'look');
  await page.locator('#illustration-step-seg [data-v=compo]').click();
  await page.evaluate(() => (window as any).__cms.setSheet('full'));
  const mix = () => st<Record<string, unknown>>(page, 'st.illustration.mix');

  // Médaillon : carré, taille, position
  await page.locator('#compo-seg [data-v=medallion]').click();
  await page.locator('#mix-shape-seg [data-v=square]').click();
  await expect.poll(async () => (await mix()).shape).toBe('square');
  await page.locator('#slider-mix-size').fill('60'); await expect.poll(async () => (await mix()).size).toBe(60);
  await page.locator('#slider-mix-px').fill('10'); await page.locator('#slider-mix-py').fill('20');
  await expect.poll(async () => [(await mix()).px, (await mix()).py]).toEqual([10, 20]);
  const g = await page.evaluate(() => { const m = (window as any).__cms.ui.slotCss; return [m.x, m.y, m.w, m.h]; });
  expect(g[2]).toBeCloseTo(g[3], 0);   // carré
  await page.locator('#mix-pos-seg [data-v=top]').click();   // un choix de position rend la main à la composition
  await expect.poll(async () => [(await mix()).px, (await mix()).py]).toEqual([null, null]);
  await page.locator('#btn-mix-reset').isHidden();

  // Échange des rôles : la carte couvre l'affiche
  await page.locator('#mix-swap').check();
  await expect.poll(async () => (await mix()).swap).toBe(true);
  const slot = await page.evaluate(() => { const m = (window as any).__cms.ui.slotCss, p = (window as any).__cms.ui.posterCss; return [m.w / p.w, m.h / p.h]; });
  expect(slot[0]).toBeCloseTo(1, 2); expect(slot[1]).toBeCloseTo(1, 2);
  await page.locator('#mix-swap').uncheck();

  // Vignette : forme ; empilé : jonction libre
  await page.locator('#compo-seg [data-v=vignette]').click();
  await page.locator('#mix-vshape-seg [data-v=circle]').click(); await expect.poll(async () => (await mix()).vshape).toBe('circle');
  await page.locator('#compo-seg [data-v=stacked]').click();
  await page.locator('#slider-mix-cut').fill('30'); await expect.poll(async () => (await mix()).cut).toBe(30);
  const h = await page.evaluate(() => { const m = (window as any).__cms.ui.slotCss, p = (window as any).__cms.ui.posterCss; return m.y / p.h; });
  expect(h).toBeCloseTo(0.3, 1);
  void png;
  expect(pageErrors).toEqual([]);
});
