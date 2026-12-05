// Parcours 57 (#189) : l'aperçu montre ce que donnera l'affiche. Moteur GPU : la carte interactive est dessinée au zoom même de
// l'affiche (mêmes tuiles, même niveau de détail que l'export et que le rendu net de la loupe), dans un cadre de largeur de référence
// réduit à la taille de l'aperçu. Vignette de Mes affiches : le tirage de la carte y est appliqué.
import {expect, more, fold, openApp, settled, tab, test, useFileEngine} from './support.js';

test('moteur GPU : carte interactive au zoom de l\'affiche, cadre de référence réduit à l\'aperçu', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await page.waitForFunction(() => !!(window as any).__cms.mlMap, null, {timeout: 20000});
  const m = () => page.evaluate(() => { const c = (window as any).__cms, el = document.getElementById('ml-map')!, slot = document.getElementById('slot')!.getBoundingClientRect();
    return {zoom: c.doc.places.zoom, mapZoom: c.mlMap.getZoom(), width: el.offsetWidth, shown: el.getBoundingClientRect().width, slot: slot.width,
      canvas: c.mlMap.getCanvas().width, dpr: c.ui.dpr}; });
  const a = await m();
  expect(a.width).toBe(800);                                   // REF_W : largeur de référence du cadre carte
  expect(Math.abs(a.mapZoom - a.zoom)).toBeLessThan(1e-6);     // même zoom que l'export : mêmes tuiles
  expect(Math.abs(a.shown - a.slot)).toBeLessThan(1);          // réduite à la taille du cadre de l'aperçu
  expect(Math.abs(a.canvas - a.slot * a.dpr)).toBeLessThanOrEqual(2);   // densité compensée : aucun flou
  // zoom changé depuis le document : la carte suit, au même zoom
  await page.evaluate(() => (window as any).__cms.mlMap.jumpTo({center: [1.3359, 47.5861], zoom: 15.25}));
  await expect.poll(async () => (await m()).zoom).toBeCloseTo(15.25, 5);
  expect(pageErrors).toEqual([]);
});

test('Mes affiches : la vignette porte le tirage de la carte', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look'); await more(page, 'look'); await fold(page, 'fold-more-fx'); await settled(page);
  const thumb = async (name: string) => { await page.evaluate(n => (window as any).__cms.saveCurrent(n, true), name);
    return page.evaluate(n => (window as any).__cms.loadSaves().find((s: {name: string}) => s.name === n)?.thumb as string, name); };
  const plain = await thumb('Sans tirage');
  await page.getByRole('group', {name: 'Tirage de la carte'}).getByRole('button', {name: 'Cyanotype'}).click(); await settled(page);
  const toned = await thumb('Cyanotype');
  expect(plain && toned).toBeTruthy();
  expect(toned).not.toBe(plain);
  // fond bleu de Prusse au centre de la carte de la vignette
  const px = await page.evaluate(async src => { const im = new Image(); im.src = src; await im.decode();
    const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const x = cv.getContext('2d')!; x.drawImage(im, 0, 0);
    let b = 0; const d = x.getImageData(0, 0, im.width, Math.round(im.height * 0.6)).data; for (let i = 0; i < d.length; i += 4) if (d[i + 2]! > d[i]! + 40) b++; return b / (d.length / 4); }, toned);
  expect(px).toBeGreaterThan(0.2);
  expect(pageErrors).toEqual([]);
});

test('moteur GPU : un changement de tirage redessine aussitôt l\'aperçu', async ({page, pageErrors}) => {
  // Le tirage ne change pas le style MapLibre : sans nouveau dessin demandé, la carte interactive restait sans tirage (ou avec le précédent)
  // TileJSON d'OpenFreeMap simulé, tuiles vides : le style se charge sans réseau
  await page.route('https://tiles.openfreemap.org/**', r => r.request().url().endsWith('/planet')
    ? r.fulfill({contentType: 'application/json', body: JSON.stringify({tilejson: '3.0.0', tiles: ['https://tiles.openfreemap.org/vide/{z}/{x}/{y}.pbf'], minzoom: 0, maxzoom: 14})})
    : r.fulfill({contentType: 'application/x-protobuf', body: Buffer.alloc(0)}));
  await openApp(page, {consent: true, welcomed: true});
  await page.waitForFunction(() => !!(window as any).__cms.mlMap?.isStyleLoaded(), null, {timeout: 20000});
  await tab(page, 'look'); await more(page, 'look'); await fold(page, 'fold-more-fx');
  const group = page.getByRole('group', {name: 'Tirage de la carte'}), layer = page.locator('#ml-map canvas.tone-live');
  /** Couleur moyenne de la couche du tirage (fond de carte : les tuiles ne sont pas servies dans les parcours) */
  const mean = () => page.evaluate(() => { const c = document.querySelector<HTMLCanvasElement>('#ml-map canvas.tone-live');
    if (!c || c.hidden) return null; const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, s = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) { s[0] += d[i]!; s[1] += d[i + 1]!; s[2] += d[i + 2]!; } return s.map(v => Math.round(v / (d.length / 4))); });
  await group.getByRole('button', {name: 'Cyanotype'}).click();
  await expect(layer).toBeVisible();
  await expect.poll(async () => { const m = await mean(); return !!m && m[2]! > m[0]! + 40; }).toBe(true);   // bleu de Prusse
  await group.getByRole('button', {name: 'Néon'}).click();
  await expect.poll(async () => { const m = await mean(); return !!m && m[0]! + m[1]! + m[2]! < 120; }).toBe(true);   // fond de nuit
  await group.getByRole('button', {name: 'Aucun'}).click();
  await expect(layer).toBeHidden();
  expect(pageErrors).toEqual([]);
});
