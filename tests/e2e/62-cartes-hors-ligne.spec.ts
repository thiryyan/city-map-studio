// Parcours 62 (#203) : cartes hors ligne. Une carte importée est gardée et rechargée après un redémarrage ; la zone de la carte s'enregistre en objets
// (GeoJSON) et en tuiles (PMTiles) ; les fichiers se téléchargent, se réimportent ; la carte GPU lit l'archive sans aucune requête réseau.
// OpenFreeMap est simulé par les tuiles figées de la ville de test (tests/fixtures/tiles/, zoom 14).
import {readFileSync} from 'node:fs';
import {aboutEngine, expect, openApp, OSM, tab, test} from './support.js';
import type {Page} from '@playwright/test';

const TILE = (z: string, x: string, y: string) => { try { return readFileSync(new URL(`../fixtures/tiles/${z}/${x}/${y}.pbf`, import.meta.url)); } catch { return null; } };
const CORS = {'access-control-allow-origin': '*'};
/** OpenFreeMap simulé : TileJSON, tuiles figées au zoom 14, 404 ailleurs ; `hits` compte les requêtes reçues */
async function ofm(page: Page, hits: {n: number}) {
  await page.route('https://tiles.openfreemap.org/**', r => {
    hits.n++; const u = r.request().url();
    if (u.endsWith('/planet')) return r.fulfill({contentType: 'application/json', headers: CORS, body: JSON.stringify({tilejson: '3.0.0', tiles: ['https://tiles.openfreemap.org/planet/essai/{z}/{x}/{y}.pbf'], minzoom: 0, maxzoom: 14})});
    const m = /\/(\d+)\/(\d+)\/(\d+)\.pbf$/.exec(u), t = m && TILE(m[1]!, m[2]!, m[3]!);
    return t ? r.fulfill({contentType: 'application/x-protobuf', headers: CORS, body: t}) : r.fulfill({status: 404, headers: CORS, body: ''});
  });
}
const openSection = async (page: Page) => { await aboutEngine(page); const f = page.locator('#fold-prefs-offline'); if (!(await f.evaluate(e => (e as HTMLDetailsElement).open))) await f.locator('> summary').click(); };

test('carte importée : gardée dans la bibliothèque et rechargée sans réseau après un redémarrage', async ({page, pageErrors, external}) => {
  await openApp(page, {welcomed: true});   // aucun accord : le moteur Fichier ne contacte aucun service
  const dismiss = async () => { const b = page.getByRole('button', {name: 'Travailler hors ligne'}); if (await b.isVisible()) await b.click(); };
  await dismiss();
  await page.evaluate(() => (window as any).__cms.setEngine('file', true));
  await aboutEngine(page);
  await page.locator('#file-in').setInputFiles({name: 'ville-test.json', mimeType: 'application/json', buffer: Buffer.from(OSM)});
  await page.waitForFunction(() => !!(window as any).__cms.osmData, null, {timeout: 10000});
  await expect(page.locator('#in-use')).toContainText('Fichier · hors ligne'); await expect(page.locator('#in-use')).toContainText('ville-test.json');
  await page.locator('#prefs-close').click();
  await openSection(page);
  const row = page.locator('#offline-list li');
  await expect(row).toHaveCount(1); await expect(row).toContainText('ville-test'); await expect(row).toContainText('objets');
  // Le même fichier réimporté n'ajoute rien
  await page.locator('#file-in').setInputFiles({name: 'ville-test.json', mimeType: 'application/json', buffer: Buffer.from(OSM)});
  await page.waitForTimeout(500); await expect(row).toHaveCount(1);
  // Redémarrage : aucune donnée en mémoire ; le moteur Fichier recharge la carte gardée
  await page.reload();
  await page.waitForFunction(() => !!(window as any).__cms?.doc && document.getElementById('poster'), null, {timeout: 20000});
  expect(await page.evaluate(() => (window as any).__cms.osmData)).toBeNull();
  await dismiss();
  await page.evaluate(() => (window as any).__cms.setEngine('file', true));
  await page.waitForFunction(() => !!(window as any).__cms.osmData, null, {timeout: 10000});
  expect(await page.evaluate(() => (window as any).__cms.osmData.count)).toBeGreaterThan(20);
  // Renommer puis supprimer
  await openSection(page);
  await page.locator('[data-rename]').click(); await page.getByLabel(/Nouveau nom/).fill('Ma ville'); await page.getByRole('button', {name: 'Valider'}).click();
  await expect(row).toContainText('Ma ville');
  await page.locator('[data-delete]').click(); await page.locator('[data-delete-yes]').click();
  await expect(page.locator('#offline-empty')).toBeVisible();
  expect(external).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('enregistrer la zone : objets et tuiles, fichiers téléchargés et réimportés, carte GPU sans réseau', async ({page, pageErrors}) => {
  test.setTimeout(150_000);
  const hits = {n: 0}; await ofm(page, hits);
  await openApp(page, {consent: true, welcomed: true});
  await page.waitForFunction(() => !!(window as any).__cms.mlMap?.isStyleLoaded(), null, {timeout: 30000});
  await openSection(page);
  await page.locator('#btn-offline-save').click();
  await expect(page.locator('#offline-tiles-hint')).toContainText('tuiles'); await expect(page.locator('#offline-objects')).toBeChecked(); await expect(page.locator('#offline-tiles')).toBeChecked();
  await page.locator('#offline-name').fill('Blois essai');
  await page.locator('#offline-go').click();
  const item = page.locator('#offline-list li');
  await expect(item).toHaveCount(1, {timeout: 90_000});
  await expect(item).toContainText('Blois essai'); await expect(item).toContainText('objets'); await expect(item).toContainText('tuiles');
  await expect(page.locator('#offline-form')).toHaveCount(0);   // formulaire refermé
  expect(hits.n).toBeGreaterThan(0);

  // Fichier d'objets : un GeoJSON avec ses métadonnées
  const [dlObjects] = await Promise.all([page.waitForEvent('download'), item.locator('[data-dl="objects"]').click()]);
  expect(dlObjects.suggestedFilename()).toBe('blois-essai.geojson');
  const gj = JSON.parse(readFileSync((await dlObjects.path())!, 'utf8'));
  expect(gj.type).toBe('FeatureCollection'); expect(gj.features.length).toBeGreaterThan(20);
  expect(gj.cms_map).toMatchObject({format: 'city-map-studio/map', name: 'Blois essai', zoom: 14}); expect(gj.cms_map.attribution).toContain('OpenStreetMap'); expect(gj.cms_map.license).toContain('ODbL');
  const layers = new Set(gj.features.map((f: any) => f.properties.omt_layer)); for (const l of ['building', 'transportation', 'water']) expect(layers.has(l), l).toBe(true);
  // Archive de tuiles : une archive PMTiles version 3
  const [dlTiles] = await Promise.all([page.waitForEvent('download'), item.locator('[data-dl="tiles"]').click()]);
  expect(dlTiles.suggestedFilename()).toBe('blois-essai.pmtiles');
  const pm = readFileSync((await dlTiles.path())!); expect(pm.subarray(0, 7).toString()).toBe('PMTiles'); expect(pm[7]).toBe(3);

  // Utiliser les objets : le moteur Fichier les relit
  await item.locator('[data-use]').click();
  await page.waitForFunction(() => (window as any).__cms.ui.engine === 'file' && !!(window as any).__cms.osmData, null, {timeout: 15000});
  expect(await page.evaluate(() => (window as any).__cms.osmData.count)).toBeGreaterThan(20);

  // Supprimer la carte puis réimporter l'archive : elle revient avec ses tuiles
  await openSection(page);
  await item.locator('[data-delete]').click(); await page.locator('[data-delete-yes]').click(); await expect(page.locator('#offline-empty')).toBeVisible();
  await page.locator('#file-in').setInputFiles((await dlTiles.path())!);
  await expect(item).toHaveCount(1, {timeout: 15000}); await expect(item).toContainText('tuiles'); await expect(item).not.toContainText('objets');

  // Activer la carte GPU hors ligne, couper tout accès à OpenFreeMap, redémarrer : la carte se redessine depuis l'archive
  await item.locator('[data-pack-on]').click();
  await page.waitForFunction(() => (window as any).__cms.ui.engine === 'maplibre', null, {timeout: 15000});
  const blocked = {n: 0}; await page.route('https://tiles.openfreemap.org/**', r => { blocked.n++; return r.abort(); });
  await page.reload();
  await page.waitForFunction(() => !!(window as any).__cms?.doc && document.getElementById('poster'), null, {timeout: 20000});
  await page.waitForFunction(() => { const m = (window as any).__cms.mlMap; return !!m?.isStyleLoaded() && m.querySourceFeatures('omt', {sourceLayer: 'building'}).length > 0; }, null, {timeout: 30000});
  expect(blocked.n, 'aucune requête vers OpenFreeMap avec la carte hors ligne').toBe(0);
  // Le mode choisi est « Hors ligne · carte gardée » ; sortir de la zone gardée propose de passer en ligne
  await tab(page, 'place');
  await expect(page.locator('#offline-cover')).toContainText('Gardé hors ligne');
  await page.getByRole('searchbox', {name: 'Adresse ou ville'}).fill('10, 10'); await page.getByRole('searchbox', {name: 'Adresse ou ville'}).press('Enter');
  await page.getByRole('button', {name: 'Carte + repère'}).click();
  await expect(page.locator('#offline-cover')).toContainText('Aucune carte gardée pour ce lieu');
  await page.locator('#btn-cover-prefs').click(); await expect(page.locator('#prefs')).toBeVisible(); await page.locator('#prefs-close').click();   // lien direct vers les Préférences
  await expect(page.getByText('Hors de la zone de la carte gardée')).toBeVisible();
  await expect(page.getByRole('button', {name: 'Passer en ligne'})).toBeVisible();
  await openSection(page);
  await expect(page.locator('#engine-seg [aria-pressed="true"]')).toHaveText('Hors ligne · carte gardée');
  await expect(page.locator('#in-use')).toContainText('Vectoriel GPU · hors ligne'); await expect(page.locator('#in-use')).toContainText('Blois essai');
  await expect(page.locator('#offline-active')).toBeVisible();
  await page.locator('#offline-active .lnk').click();
  await expect(page.locator('#offline-active')).toHaveCount(0);
  await expect(page.locator('#in-use')).toContainText('Vectoriel GPU · en ligne');
  expect(pageErrors).toEqual([]);
});
