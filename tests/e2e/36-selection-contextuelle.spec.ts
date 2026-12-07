// Parcours 36 (#182, chantier E) : en Modification, toucher un élément le choisit pour le déplacer (le sélecteur « Que déplacer ? » n'existe plus) ;
// un toucher à vide choisit le calque touché ; le repère et le tracé sont des commandes (« Placer le repère », « Dessiner le tracé à la main »).
import type {Page} from '@playwright/test';
import {expect, frames, intentOf, openApp, settled, stable, tab, test, useFileEngine} from './support.js';

const LINK = 'https://example.org/souvenir';
const centerOf = (page: Page, kind: string) => page.evaluate(k => {
  const e = (window as any).__cms.journal.find((x: any) => x.kind === k), cv = document.getElementById('cv-over') as HTMLCanvasElement, r = document.getElementById('poster')!.getBoundingClientRect();
  return e ? {x: r.left + (e.bbox.x1 + e.bbox.x2) / 2 * r.width / cv.width, y: r.top + (e.bbox.y1 + e.bbox.y2) / 2 * r.height / cv.height} : null;
}, kind);
/** Bascule Lecture / Modification, puis attend que le panneau se soit réduit et que l'affiche ait pris sa place : les positions lues ensuite sont les bonnes */
const edit = async (page: Page) => { await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^(Modifier|Terminer)/}).click(); await stable(page); };

test('toucher le code le choisit, toucher à vide revient à la carte ; aucun sélecteur', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await tab(page, 'story', {folded: true});
  await page.locator('#sound summary').click();
  await page.locator('#qr-content').fill(LINK);
  await expect.poll(() => centerOf(page, 'qr')).not.toBeNull();
  await settled(page);
  await edit(page);
  expect(await intentOf(page)).toBe('map');
  await expect(page.locator('#intent-bar, #intent-seg')).toHaveCount(0);
  // Toucher le code : il est choisi (il reçoit les gestes, la carte devient inerte), son menu s'ouvre, l'indication nomme l'élément
  const qr = (await centerOf(page, 'qr'))!;
  await page.mouse.click(qr.x, qr.y);
  await expect.poll(() => intentOf(page)).toBe('qr');
  await expect(page.locator('#toast')).toHaveText('Code QR · Glissez le code pour le déplacer');
  await expect(page.locator('#hit-qr')).toBeVisible();
  await expect(page.locator('#ctx-menu')).toBeVisible();
  // Toucher à vide, loin du code : retour à la carte
  const slot = (await page.locator('#slot').boundingBox())!;
  await page.mouse.click(slot.x + slot.width * 0.5, slot.y + slot.height * 0.45);
  await expect.poll(() => intentOf(page)).toBe('map');
  await expect(page.locator('#hit-qr')).toBeHidden();
  expect(pageErrors).toEqual([]);
});

test('toucher un texte le choisit et le rend déplaçable ; toucher à vide choisit l\'image', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await page.evaluate(() => (window as any).__cms.setKind('illustration'));
  await tab(page, 'look'); await page.locator('#btn-to-image').click();
  const png = Buffer.from(await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 900; c.height = 1270; const x = c.getContext('2d')!; x.fillStyle = '#7FB2D6'; x.fillRect(0, 0, 900, 1270);
    const b: Blob = await new Promise(r => c.toBlob(b => r(b!), 'image/png')); return [...new Uint8Array(await b.arrayBuffer())];
  }));
  await page.locator('#illustration-in').setInputFiles({name: 'ciel.png', mimeType: 'image/png', buffer: png});
  await page.waitForFunction(() => (window as any).__cms.illusReady(), null, {timeout: 15000});
  await settled(page);
  await edit(page);
  expect(await intentOf(page)).toBe('illus');
  const title = (await centerOf(page, 'title'))!;
  await page.mouse.click(title.x, title.y);
  await expect.poll(() => intentOf(page)).toBe('text');
  await expect(page.locator('#text-minibar')).toBeVisible();
  await expect(page.locator('#hit-title')).toBeVisible();
  await expect(page.locator('#hit-title')).toHaveCSS('pointer-events', 'auto');
  await stable(page, '#hit-title');   // le choix est posé : les gestes passent au bloc de texte (lent en CI)
  // « Position » : le texte reste choisi pour le déplacement (sans revenir à la carte, qui suivrait le glisser)
  await page.locator('#btn-text-move').click();
  await expect(page.locator('#toast')).toHaveText('Glissez le texte pour le déplacer');
  await frames(page); expect(await intentOf(page)).toBe('text');
  // Glisser le titre : il bouge (et seulement lui)
  const cy = async () => (await centerOf(page, 'title'))!.y, y0 = await cy();
  const hb = (await page.locator('#hit-title').boundingBox())!;
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.mouse.down(); await page.mouse.move(hb.x + hb.width / 2 + 30, hb.y + hb.height / 2 + 50, {steps: 6}); await page.mouse.up();
  await expect.poll(cy).toBeGreaterThan(y0 + 20);
  // Toucher l'image, à vide : elle est choisie
  const P = (await page.locator('#poster').boundingBox())!;
  await page.mouse.click(P.x + P.width * 0.5, P.y + P.height * 0.62);
  await expect.poll(() => intentOf(page)).toBe('illus');
  expect(pageErrors).toEqual([]);
});

test('le repère et le tracé sont des commandes, pas des choix de sélecteur', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  // Le lieu › « Placer le repère sur la carte » : la Modification n'est pas nécessaire, le toucher suivant pose le repère
  await tab(page, 'place');
  await page.locator('#btn-place2').click();
  expect(await page.evaluate(() => (window as any).__cms.ui.placing)).toBe(true);
  const slot = (await page.locator('#slot').boundingBox())!;
  await page.mouse.click(slot.x + slot.width * 0.4, slot.y + slot.height * 0.4);
  expect(await page.evaluate(() => (window as any).__cms.ui.placing)).toBe(false);
  // Le lieu › Itinéraire › « Dessiner le tracé à la main » : Modification sur le tracé ; pendant le tracé, un toucher ajoute un point sans changer la sélection
  await tab(page, 'place');
  await page.locator('#btn-route-draw').click();
  await expect.poll(() => intentOf(page)).toBe('draw');
  await page.mouse.click(slot.x + slot.width * 0.3, slot.y + slot.height * 0.3);
  expect(await intentOf(page)).toBe('draw');
  await page.locator('#draw-done').click();
  expect(await intentOf(page)).toBe('map');
  expect(pageErrors).toEqual([]);
});

test('glisser un texte dès le premier geste : il est choisi et déplacé, l\'image reste en place', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await page.evaluate(() => (window as any).__cms.setKind('illustration'));
  await tab(page, 'look'); await page.locator('#btn-to-image').click();
  const png = Buffer.from(await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 900; c.height = 1270; const x = c.getContext('2d')!; x.fillStyle = '#7FB2D6'; x.fillRect(0, 0, 900, 1270);
    const b: Blob = await new Promise(r => c.toBlob(b => r(b!), 'image/png')); return [...new Uint8Array(await b.arrayBuffer())];
  }));
  await page.locator('#illustration-in').setInputFiles({name: 'ciel.png', mimeType: 'image/png', buffer: png});
  await page.waitForFunction(() => (window as any).__cms.illusReady(), null, {timeout: 15000});
  await settled(page);
  await edit(page);
  expect(await intentOf(page)).toBe('illus');
  // la mise en page de l'illustration se pose en deux temps : on attend que le titre ne bouge plus avant de le saisir
  let last = -1; await expect.poll(async () => { const y = (await centerOf(page, 'title'))!.y; const ok = Math.abs(y - last) < 0.5; last = y; await frames(page, 8); return ok; }, {timeout: 15000}).toBe(true);
  const hb = (await page.locator('#hit-title').boundingBox())!, t0 = {x: hb.x + hb.width / 2, y: hb.y + hb.height / 2}, y0 = (await centerOf(page, 'title'))!.y, il0 = await page.evaluate(() => JSON.stringify((window as any).__cms.doc.illustration ?? null));
  await page.mouse.move(t0.x, t0.y); await page.mouse.down(); await page.mouse.move(t0.x + 30, t0.y + 50, {steps: 8}); await page.mouse.up();
  await expect.poll(async () => (await centerOf(page, 'title'))!.y).toBeGreaterThan(y0 + 20);
  await expect.poll(() => intentOf(page)).toBe('text');
  expect(await page.evaluate(() => JSON.stringify((window as any).__cms.doc.illustration ?? null))).toBe(il0);
  expect(pageErrors).toEqual([]);
});
