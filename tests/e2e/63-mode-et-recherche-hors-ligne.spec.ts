// Parcours 63 (#205) : choix « En ligne / Hors ligne » dans les Préférences, recherche d'un lieu dans les cartes gardées, état de disponibilité du lieu.
import {aboutEngine, expect, openApp, tab, test} from './support.js';

const pt = (lon: number, lat: number, props: object) => ({type: 'Feature', geometry: {type: 'Point', coordinates: [lon, lat]}, properties: props});
const GJ = {type: 'FeatureCollection', features: [
  {type: 'Feature', geometry: {type: 'Polygon', coordinates: [[[1.333, 47.585], [1.338, 47.585], [1.338, 47.588], [1.333, 47.588], [1.333, 47.585]]]}, properties: {building: 'yes'}},
  {type: 'Feature', geometry: {type: 'LineString', coordinates: [[1.33, 47.584], [1.34, 47.589]]}, properties: {highway: 'residential', name: 'Rue du Test'}},
  pt(1.3359, 47.5861, {place: 'city', name: 'Blois'}), pt(1.334, 47.587, {place: 'suburb', name: 'Vienne'})]};
const NOM = [{lat: '48.8584', lon: '2.2945', display_name: 'Tour Eiffel, Paris, France', name: 'Tour Eiffel', osm_type: 'way', osm_id: 1, address: {city: 'Paris', country: 'France'}}];

test('mode de la carte et recherche hors ligne dans les cartes gardées', async ({page, pageErrors}) => {
  await page.addInitScript(() => { (window as any).__cmsTestConfig = {geoTimeout: 3000, geoRetry: 300, geoInterval: 100}; });
  const queries: string[] = [];
  await page.route('https://nominatim.openstreetmap.org/**', r => { queries.push(new URL(r.request().url()).searchParams.get('q') || ''); return r.fulfill({contentType: 'application/json', headers: {'Access-Control-Allow-Origin': '*'}, body: JSON.stringify(NOM)}); });
  await page.route('https://tiles.openfreemap.org/**', r => r.abort());
  await openApp(page, {welcomed: true});
  const refuse = page.getByRole('button', {name: 'Travailler hors ligne'}); if (await refuse.isVisible()) await refuse.click();
  await page.evaluate(() => (window as any).__cms.setEngine('file', true));
  await aboutEngine(page);
  await page.locator('#file-in').setInputFiles({name: 'lieux-test.geojson', mimeType: 'application/geo+json', buffer: Buffer.from(JSON.stringify(GJ))});
  await page.waitForFunction(() => !!(window as any).__cms.osmData, null, {timeout: 10000});
  // Le sélecteur dit où l'on en est
  const on = page.locator('#engine-seg [aria-pressed="true"]');
  await expect(on).toHaveText('Hors ligne · fichier'); await expect(page.locator('#in-use')).toContainText('lieux-test.geojson');
  await expect(page.locator('#mode-maps [data-mode-map]')).toHaveCount(1);
  await page.locator('#prefs-close').click();

  // Le lieu est gardé hors ligne
  await tab(page, 'place');
  await expect(page.locator('#offline-cover')).toContainText('Gardé hors ligne'); await expect(page.locator('#offline-cover')).toContainText('lieux-test');
  // Recherche par nom dans la carte gardée, sans réseau
  const q = page.getByRole('searchbox', {name: 'Adresse ou ville'});
  await q.fill('vienne'); await q.press('Enter');
  await expect(page.locator('#results .res')).toHaveCount(1); await expect(page.locator('#results')).toContainText('Vienne'); await expect(page.locator('[data-cover]').first()).toContainText('Carte gardée : lieux-test');
  expect(queries).toEqual([]);
  await page.waitForTimeout(400);   // anti-rebond de la validation
  // Un lieu absent : message et recherche en ligne à la demande
  await q.fill('Tour Eiffel'); await q.press('Enter');
  await expect(page.locator('#results')).toContainText('Aucun lieu gardé hors ligne');
  await page.locator('#btn-search-online').click();
  await page.getByRole('button', {name: 'Afficher la carte'}).click();   // l'accord réseau est demandé ici
  await expect(page.locator('#results .res')).toHaveCount(1); await expect(page.locator('#results')).toContainText('Tour Eiffel');
  await expect(page.locator('[data-cover]').first()).toContainText('Pas de carte gardée');
  expect(queries).toEqual(['Tour Eiffel']);
  await expect(page.locator('#btn-search-online')).toHaveCount(0);

  // Hors ligne · carte gardée : aucune archive de tuiles, la liste le dit ; En ligne : accord déjà donné, aucune question
  await aboutEngine(page);
  await page.getByRole('button', {name: 'Hors ligne · carte gardée'}).click();
  await expect(page.locator('#mode-none')).toContainText('Aucune carte à tuiles'); await expect(on).toHaveText('Hors ligne · carte gardée');
  await page.getByRole('button', {name: 'En ligne', exact: true}).click();
  await expect(on).toHaveText('En ligne'); await expect(page.locator('#in-use')).toContainText('Vectoriel GPU · en ligne');
  await expect(page.locator('#mode-list')).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test('un lieu d\'une autre carte gardée : cette carte est chargée', async ({page, pageErrors}) => {
  await openApp(page, {welcomed: true});
  const refuse = page.getByRole('button', {name: 'Travailler hors ligne'}); if (await refuse.isVisible()) await refuse.click();
  await page.evaluate(() => (window as any).__cms.setEngine('file', true));
  await aboutEngine(page);
  const other = {type: 'FeatureCollection', features: [
    {type: 'Feature', geometry: {type: 'Polygon', coordinates: [[[0.68, 47.39], [0.7, 47.39], [0.7, 47.4], [0.68, 47.4], [0.68, 47.39]]]}, properties: {building: 'yes'}},
    {type: 'Feature', geometry: {type: 'LineString', coordinates: [[0.67, 47.38], [0.71, 47.41]]}, properties: {highway: 'residential', name: 'Rue Autre'}},
    pt(0.69, 47.395, {place: 'city', name: 'Tours'})]};
  for (const [name, data] of [['tours.geojson', other], ['blois.geojson', GJ]] as const) {
    await page.locator('#file-in').setInputFiles({name, mimeType: 'application/geo+json', buffer: Buffer.from(JSON.stringify(data))});
    await expect(page.locator('#in-use')).toContainText(name);
  }
  await page.locator('#prefs-close').click();
  await tab(page, 'place');
  await expect(page.locator('#offline-cover')).toContainText('blois');
  const q = page.getByRole('searchbox', {name: 'Adresse ou ville'});
  await q.fill('tours'); await q.press('Enter');
  await expect(page.locator('#results')).toContainText('Carte gardée : tours');
  await page.getByRole('button', {name: 'Carte + repère'}).click();
  await expect(page.locator('#offline-cover')).toContainText('tours');
  await expect.poll(() => page.evaluate(() => { const e = (window as any).__cms.osmData.extent; return e.w < 0.7 && e.e > 0.67 && e.e < 1; })).toBe(true);   // les objets de la carte « tours »
  expect(pageErrors).toEqual([]);
});
