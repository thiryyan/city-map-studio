// Parcours 27 (#166) : guides magnétiques. Pendant le glissement d'un texte, une ligne fine montre l'axe auquel le bloc s'aimante
// (6 px d'écran de tolérance) ; elle disparaît au lâcher et n'est jamais dans le canevas. Alt maintenu : pas d'aimantation.
// Les cibles elles-mêmes (marges, zone de sécurité, autres éléments, repère) sont testées sous Node (tests/node/snap.test.ts).
import type {Page} from '@playwright/test';
import {expect, openApp, tab, test, useFileEngine} from './support.js';

/** Affiche illustrée avec une image (le choix « Textes » de la Modification n'existe que sur une affiche illustrée) */
async function illustrated(page: Page) {
  await page.evaluate(() => (window as any).__cms.setKind('illustration'));
  await tab(page, 'look'); await page.locator('#btn-to-image').click();
  const png = Buffer.from(await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 900; c.height = 1270; const x = c.getContext('2d')!; x.fillStyle = '#7FB2D6'; x.fillRect(0, 0, 900, 1270);
    const b: Blob = await new Promise(r => c.toBlob(b => r(b!), 'image/png')); return [...new Uint8Array(await b.arrayBuffer())];
  }));
  await page.locator('#illustration-in').setInputFiles({name: 'ciel.png', mimeType: 'image/png', buffer: png});
  await page.waitForFunction(() => (window as any).__cms.illusReady(), null, {timeout: 15000});
}

const title = (page: Page) => page.evaluate(() => { const c = (window as any).__cms, e = c.journal.find((j: any) => j.kind === 'title'), cv = document.getElementById('cv-over') as HTMLCanvasElement;
  return {cx: (e.bbox.x1 + e.bbox.x2) / 2 / cv.width}; });

test('texte : ligne de guide pendant le glissement, accroche à l’axe, rien avec Alt', async ({page, pageErrors}) => {
  await page.setViewportSize({width: 1280, height: 900});
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page); await illustrated(page);
  await page.waitForTimeout(1700);
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^Modifier/}).click();
  await page.locator('#intent-seg [data-v=text]').click();
  const hit = page.locator('#hit-title'); await expect(hit).toBeVisible();
  const P = (await page.locator('#poster').boundingBox())!, b = (await hit.boundingBox())!, t0 = await title(page);
  expect(Math.abs(t0.cx - 0.5)).toBeLessThan(0.002);                                       // titre centré au départ
  const sx = b.x + b.width / 2, sy = b.y + b.height / 2;
  // Glisser de 3 px à droite et 40 px vers le bas : l'axe vertical du centre retient le bloc, sa ligne paraît
  await page.mouse.move(sx, sy); await page.mouse.down();
  await page.mouse.move(sx + 3, sy + 40, {steps: 6});
  await expect(page.locator('#snap-guides .snapline.v')).toHaveCount(1);
  expect(await page.locator('#snap-guides .snapline.v').evaluate(l => (l as HTMLElement).style.left)).toBe('50%');
  await page.mouse.up();
  await expect(page.locator('#snap-guides .snapline')).toHaveCount(0);                      // ligne effacée au lâcher
  await expect.poll(async () => Math.abs((await title(page)).cx - 0.5)).toBeLessThan(0.002);
  // Alt maintenu : pas d'aimantation, le bloc suit le doigt
  const b2 = (await hit.boundingBox())!;
  await page.keyboard.down('Alt');
  await page.mouse.move(b2.x + b2.width / 2, b2.y + b2.height / 2); await page.mouse.down();
  await page.mouse.move(b2.x + b2.width / 2 + 3, b2.y + b2.height / 2 + 1, {steps: 4});
  await expect(page.locator('#snap-guides .snapline')).toHaveCount(0);
  await page.mouse.up(); await page.keyboard.up('Alt');
  await expect.poll(async () => (await title(page)).cx - 0.5).toBeGreaterThan(3 / P.width * 0.5);
  expect(pageErrors).toEqual([]);
});
