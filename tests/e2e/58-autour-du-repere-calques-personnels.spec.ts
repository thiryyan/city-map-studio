// Parcours 58 (#187, lots 18 à 22) : loupe sur le repère ; couleur en dégradé ; halo en cœur et tracé au doigt ; zones teintées (dessinée,
// choisie par son nom) et annotations (flèche, mot manuscrit) ; néon qui clignote dans la vidéo. Gestes à la souris et au clavier.
import type {Page} from '@playwright/test';
import {expect, fold, more, openApp, settled, state, tab, test, useFileEngine} from './support.js';

const shot = (page: Page) => page.locator('#poster').screenshot();
/** Boîte d'un élément une fois immobile (l'affiche bouge pendant que la Modification replie le panneau) */
async function stableBox(page: Page, sel: string) {
  let prev = JSON.stringify(await page.locator(sel).boundingBox()), box = prev;
  for (let i = 0; i < 20; i++) { await page.waitForTimeout(150); box = JSON.stringify(await page.locator(sel).boundingBox()); if (box === prev) break; prev = box; }
  return JSON.parse(box) as {x: number; y: number; width: number; height: number};
}
/** Glisse sur la zone de dessin, de point en point (fractions de la carte) */
async function drag(page: Page, pts: [number, number][]) {
  const b = (await page.locator('#hit-sketch').boundingBox())!, at = ([x, y]: [number, number]) => [b.x + b.width * x, b.y + b.height * y] as const;
  await page.mouse.move(...at(pts[0]!)); await page.mouse.down();
  for (const p of pts.slice(1)) await page.mouse.move(...at(p), {steps: 4});
  await page.mouse.up();
}
const ring = (n = 16): [number, number][] => Array.from({length: n + 1}, (_, i) => [0.5 + 0.25 * Math.cos(i / n * 2 * Math.PI), 0.5 + 0.25 * Math.sin(i / n * 2 * Math.PI)]);

test('loupe : médaillon, réglages, annulation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'place'); await fold(page, 'fold-loupe'); await settled(page);
  await expect(page.locator('#slider-loupe-zoom')).toHaveCount(0);
  const before = await shot(page);
  await page.locator('#loupe-on').check();
  await expect.poll(() => state(page, 'st.style.loupe.on')).toBe(true);
  await expect(page.locator('#slider-loupe-zoom')).toBeVisible(); await expect(page.locator('#loupe-pos')).toBeVisible();
  await expect.poll(async () => (await shot(page)).equals(before)).toBe(false);
  await page.locator('#loupe-pos [data-v="top-left"]').click();
  await expect.poll(() => state(page, 'st.style.loupe.pos')).toBe('top-left');
  await settled(page);
  const undo = page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'});
  await undo.click(); if (await state(page, 'st.style.loupe.on')) await undo.click();
  await expect.poll(() => state(page, 'st.style.loupe.on')).toBe(false);
  expect(pageErrors).toEqual([]);
});

test('couleur en dégradé, halo en cœur puis tracé au doigt', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look'); await more(page, 'look'); await fold(page, 'fold-more-fx'); await settled(page);
  const before = await shot(page);
  await page.locator('#fx-gradient').check();
  await expect.poll(() => state(page, 'st.style.effects.gradient')).toBe(true);
  await expect(page.locator('#gradient-hint')).toBeVisible();
  await expect.poll(async () => (await shot(page)).equals(before)).toBe(false);
  // halo : la forme n'est proposée qu'avec le halo
  await expect(page.locator('#halo-shape')).toHaveCount(0);
  await page.locator('input[data-k="style.effects.halo"]').check();
  await page.locator('#halo-shape [data-v="heart"]').click();
  await expect.poll(() => state(page, 'st.style.halo.shape')).toBe('heart');
  // « Tracé au doigt » sans contour : le dessin s'ouvre ; un tour à la souris enregistre le contour en latitudes et longitudes
  await page.locator('#halo-shape [data-v="drawn"]').click();
  await expect(page.locator('#hit-sketch')).toBeVisible(); await expect(page.locator('#sketch-hint')).toContainText('contour du halo');
  await drag(page, ring());
  await expect.poll(() => state(page, 'st.places.haloPts.length')).toBeGreaterThanOrEqual(3);
  expect(await state(page, 'st.style.halo.shape')).toBe('drawn');
  expect(await state(page, 'typeof st.places.haloPts[0][0]')).toBe('number');
  await expect(page.locator('#hit-sketch')).toBeHidden();
  // au clavier : Entrée pose un cercle autour du repère
  await tab(page, 'look'); await page.locator('#btn-halo-draw').click();
  await expect(page.locator('#hit-sketch')).toBeFocused(); await page.keyboard.press('Enter');
  await expect(page.locator('#hit-sketch')).toBeHidden();
  expect(await state(page, 'st.places.haloPts.length')).toBe(24);
  expect(pageErrors).toEqual([]);
});

test('calques personnels : zone dessinée, quartier choisi par son nom, flèche et mot', async ({page, pageErrors}) => {
  await page.addInitScript(() => { (window as any).__cmsTestConfig = {geoTimeout: 3000, geoRetry: 300, geoInterval: 100}; });
  const asked: string[] = [];
  await page.route('https://nominatim.openstreetmap.org/**', route => {
    const u = new URL(route.request().url()); asked.push(u.searchParams.get('polygon_geojson') || '');
    const body = u.pathname.endsWith('/status') ? '{"status":0,"message":"OK"}' : JSON.stringify([{lat: '47.586', lon: '1.336', name: 'Vienne', display_name: 'Vienne, Blois',
      geojson: {type: 'Polygon', coordinates: [[[1.330, 47.580], [1.342, 47.580], [1.342, 47.590], [1.330, 47.590], [1.330, 47.580]]]}}]);
    return route.fulfill({status: 200, contentType: 'application/json', headers: {'Access-Control-Allow-Origin': '*'}, body});
  });
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look'); await fold(page, 'fold-look-layers'); await settled(page);
  // sous-groupes : « Mes ajouts » est le premier
  await expect(page.locator('#fold-look-layers > details > summary > span').first()).toHaveText('Mes ajouts');
  const before = await shot(page);
  // zone dessinée
  await page.locator('#btn-zone-draw').click(); await expect(page.locator('#hit-sketch')).toBeVisible();
  await drag(page, ring());
  await expect.poll(() => state(page, 'st.places.zones.length')).toBe(1);
  await expect(page.locator('#hit-sketch')).toBeHidden();
  await tab(page, 'look');
  await expect(page.locator('#adds-list li')).toHaveCount(1);
  await expect(page.locator('#add-detail')).toBeVisible();   // l'ajout qui vient d'être dessiné est choisi
  await expect.poll(async () => (await shot(page)).equals(before)).toBe(false);
  // quartier choisi par son nom : contour demandé à Nominatim
  await page.locator('#btn-zone-open').click();
  await page.locator('#zone-name').fill('Vienne, Blois'); await page.locator('#btn-zone-find').click();
  await expect.poll(() => state(page, 'st.places.zones.length')).toBe(2);
  expect(asked).toContain('1');
  await expect(page.locator('#adds-list li').nth(1)).toContainText('Vienne');
  // réglages communs, puis réglages propres à une zone
  await page.locator('#adds-common > summary').click();
  await page.locator('#slider-zone-alpha').fill('0.6');
  await expect.poll(() => state(page, 'st.style.zoneStyle.alpha')).toBeCloseTo(0.6, 2);
  await page.locator('#add-z1').click();
  await page.locator('#sel-treatment [data-v="hatch"]').click();
  await expect.poll(() => state(page, 'st.places.zones[1].treatment')).toBe('hatch');
  await page.locator('#sel-zone-label').check();
  await expect.poll(() => state(page, 'st.places.zones[1].label')).toBe(true);
  expect(await state(page, 'st.places.zones[0].treatment')).toBeUndefined();
  await page.locator('#btn-add-reset').click();
  await expect.poll(() => state(page, 'st.places.zones[1].treatment')).toBeUndefined();
  // masquer : conservé dans le document, absent de l'affiche
  const shown = await shot(page);
  await page.locator('#adds-list li').first().getByRole('button', {name: /Masquer/}).click();
  await expect.poll(() => state(page, 'st.places.zones[0].hidden')).toBe(true);
  expect(await state(page, 'st.places.zones.length')).toBe(2);
  await expect.poll(async () => (await shot(page)).equals(shown)).toBe(false);
  // retouche sur la carte : une poignée glissée déplace un sommet, en un seul changement
  await page.locator('#btn-add-retouch').click(); await expect(page.locator('#hit-personal')).toBeVisible();
  const lat0 = await state(page, 'st.places.zones[1].pts[0][0]');
  const hb = (await page.locator('#hit-personal').boundingBox())!;
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => state(page, 'st.places.zones[1].pts[0][0]')).not.toBe(lat0);
  expect(hb.width).toBeGreaterThan(0);
  await page.keyboard.press('Delete');
  await expect.poll(() => state(page, 'st.places.zones.length')).toBe(1);
  // flèche : glisser du départ vers la pointe, puis Échap
  await tab(page, 'look');
  await expect(page.locator('#hit-personal')).toBeHidden();
  await page.locator('#btn-note-arrow').click(); await expect(page.locator('#hit-sketch')).toBeVisible();
  const sk = await stableBox(page, '#hit-sketch');   // la flèche est enregistrée en latitudes et longitudes : on la retrouve dans la même disposition
  await drag(page, [[0.2, 0.2], [0.45, 0.45]]);
  await expect.poll(() => state(page, 'st.places.notes.length')).toBe(1);
  expect(await state(page, 'st.places.notes[0].kind')).toBe('arrow');
  await page.keyboard.press('Escape'); await expect(page.locator('#hit-sketch')).toBeHidden();
  // style de la flèche (réglages propres) et couleur dédiée
  await tab(page, 'look');
  await expect(page.locator('#sel-arrow-width')).toBeVisible();
  await page.locator('#sel-arrow-dash [data-v="dashed"]').click();
  await expect.poll(() => state(page, 'st.places.notes[0].dash')).toBe('dashed');
  await page.locator('#sel-arrow-head [data-v="filled"]').click();
  await expect.poll(() => state(page, 'st.places.notes[0].head')).toBe('filled');
  await page.locator('#sel-arrow-curve [data-v="straight"]').click();
  await expect.poll(() => state(page, 'st.places.notes[0].curve')).toBe('straight');
  await page.locator('#sel-note-color [data-v="custom"]').click();
  await expect.poll(() => state(page, 'st.places.notes[0].color')).toBe('custom');
  expect(await state(page, 'st.places.notes[0].ink')).toMatch(/^#[0-9a-f]{6}$/i);
  // choisir un ajout sur la carte : à côté, la sélection se vide ; sur la flèche, elle revient
  await page.locator('#btn-add-pickmap').click(); await expect(page.locator('#hit-personal')).toBeVisible();
  const pb = await stableBox(page, '#hit-personal');
  await page.mouse.click(pb.x + pb.width * 0.93, pb.y + pb.height * 0.3);
  await page.keyboard.press('Escape');
  await expect(page.locator('#hit-personal')).toBeHidden();
  await tab(page, 'look'); await expect(page.locator('#add-detail')).toHaveCount(0);
  await page.locator('#btn-add-pickmap').click(); await expect(page.locator('#hit-personal')).toBeVisible();
  await expect.poll(async () => Math.round((await stableBox(page, '#hit-personal')).width)).toBe(Math.round(sk.width));   // l'affiche bouge avec la Modification
  const pb2 = await stableBox(page, '#hit-personal');
  await page.mouse.click(pb2.x + pb2.width * 0.325, pb2.y + pb2.height * 0.325);
  await page.keyboard.press('Escape'); await expect(page.locator('#hit-personal')).toBeHidden();
  await tab(page, 'look');
  await expect(page.locator('#add-n0')).toHaveAttribute('aria-pressed', 'true');
  // mot : écrit, puis posé d'un toucher
  await tab(page, 'look');
  await page.locator('#btn-note-open').click();
  await page.locator('#note-word').fill('Notre café'); await page.locator('#btn-note-word').click();
  await expect(page.locator('#hit-sketch')).toBeVisible();
  const b = (await page.locator('#hit-sketch').boundingBox())!; await page.mouse.click(b.x + b.width * 0.6, b.y + b.height * 0.7);
  await expect.poll(() => state(page, 'st.places.notes.length')).toBe(2);
  expect(await state(page, 'st.places.notes[1].text')).toBe('Notre café');
  await tab(page, 'look');
  await expect(page.locator('#adds-list li')).toHaveCount(3);
  await expect(page.locator('#adds-list li').nth(2)).toContainText('Notre café');
  expect(pageErrors).toEqual([]);
});

test('vidéo : le néon qui clignote n\'est proposé qu\'avec le tirage néon', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'object'); await expect(page.locator('#video-flicker')).toHaveCount(0);
  await tab(page, 'look'); await more(page, 'look'); await fold(page, 'fold-more-fx');
  await page.getByRole('group', {name: 'Tirage de la carte'}).getByRole('button', {name: 'Néon'}).click();
  await expect.poll(() => state(page, 'st.style.print')).toBe('neon');
  await tab(page, 'object'); await expect(page.locator('#video-flicker')).toBeVisible(); await expect(page.locator('#video-flicker')).toBeChecked();
  expect(pageErrors).toEqual([]);
});
