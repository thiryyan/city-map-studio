// Parcours 43 (#187, lot 4) : ponts et tunnels dans « Éléments de la carte », calques Métro et tramway, Nature, Ferries dans « Calques ».
// La ville de test reçoit un pont, un tunnel, un tram, un métro en tunnel, une ligne de ferry, une zone humide et un champ ; chaque
// réglage écrit le document, déplie ses réglages, change l'aperçu ; la relecture le nomme ; l'annulation le défait.
import {expect, fold, more, OSM, openApp, settled, state, tab, test} from './support.js';
import type {Page} from '@playwright/test';

/** Ville de test enrichie des objets du lot 4, autour de son centre */
function richOsm() {
  const o = JSON.parse(OSM) as {elements: {type: string; id: number; lat?: number; lon?: number; tags?: Record<string, string>; geometry?: {lat: number; lon: number}[]}[]};
  const pts = o.elements.flatMap(e => e.geometry || (e.lat != null ? [{lat: e.lat, lon: e.lon!}] : []));
  const la = pts.reduce((a, p) => a + p.lat, 0) / pts.length, lo = pts.reduce((a, p) => a + p.lon, 0) / pts.length;
  const way = (id: number, tags: Record<string, string>, g: [number, number][]) => ({type: 'way', id, tags, geometry: g.map(([dy, dx]) => ({lat: la + dy, lon: lo + dx}))});
  const sq = (y: number, x: number, s: number): [number, number][] => [[y, x], [y, x + s], [y + s, x + s], [y + s, x], [y, x]];
  o.elements.push(way(9e9 + 1, {highway: 'primary', bridge: 'yes'}, [[0.0004, -0.006], [0.0004, 0.006]]),
    way(9e9 + 2, {highway: 'secondary', tunnel: 'yes'}, [[-0.006, 0.0011], [0.006, 0.0011]]),
    way(9e9 + 3, {railway: 'tram'}, [[-0.006, -0.0021], [0.006, -0.0019]]), way(9e9 + 4, {railway: 'subway', tunnel: 'yes'}, [[-0.0026, -0.006], [-0.0024, 0.006]]),
    way(9e9 + 5, {route: 'ferry'}, [[0.0032, -0.006], [0.0028, 0.006]]),
    way(9e9 + 6, {natural: 'wetland'}, sq(-0.0045, -0.0045, 0.0018)), way(9e9 + 7, {landuse: 'farmland'}, sq(0.0012, 0.0022, 0.0018)));
  return JSON.stringify(o);
}
const poster = (page: Page) => page.locator('#poster').screenshot();

test('ponts, tunnels, métro et tramway, nature, ferries : réglages, aperçu, relecture, annulation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await page.evaluate(osm => { const c = (window as any).__cms; c.setEngine('file', true); c.importText(osm, 'osm.json'); }, richOsm());
  await page.waitForFunction(() => !!(window as any).__cms.osmData, null, {timeout: 10000});
  await settled(page);

  await tab(page, 'look'); await fold(page, 'fold-look-map');
  let before = await poster(page);
  await page.getByRole('checkbox', {name: /Ponts soulignés/}).check();
  await expect.poll(() => state(page, 'st.style.trace.bridges')).toBe(true);
  await expect.poll(async () => (await poster(page)).equals(before)).toBe(false);
  await page.getByRole('group', {name: 'Tunnels'}).getByRole('button', {name: 'Masqués'}).click();
  await expect.poll(() => state(page, 'st.style.trace.tunnels')).toBe('hidden');
  await settled(page);

  await more(page, 'look'); await fold(page, 'fold-more-layers');
  for (const [k, name] of [['transit', 'Afficher le métro et le tramway'], ['nature', 'Afficher les zones humides et les terres agricoles'], ['ferry', 'Afficher les lignes de ferry']] as const) {
    before = await poster(page);
    await expect(page.locator(`#slider-tone-${k}`)).toHaveCount(0);
    await page.getByRole('checkbox', {name}).check();
    await expect.poll(() => state(page, `st.style.layers.${k}`)).toBe(true);
    await expect(page.locator(`#slider-tone-${k}`)).toBeVisible();
    await expect.poll(async () => (await poster(page)).equals(before)).toBe(false);
    await settled(page);
  }
  await page.locator('input[data-k="style.layerTone.nature"]').fill('0.5');
  await expect.poll(() => state(page, 'st.style.layerTone.nature')).toBe(0.5);
  await settled(page);

  await tab(page, 'object');
  await expect(page.locator('#changes-list li', {hasText: 'Tracé et mise en page'})).toContainText('ponts soulignés');
  await expect(page.locator('#changes-list li', {hasText: 'Tracé et mise en page'})).toContainText('tunnels masqués');
  const layers = page.locator('#changes-list li', {hasText: 'Calques'});
  for (const t of ['avec « Métro et tramway »', 'avec « Nature »', 'avec « Ferries »', 'nature à 50 %']) await expect(layers).toContainText(t);
  await tab(page, 'look');

  const undo = page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'});
  await undo.click(); await expect.poll(() => state(page, 'st.style.layerTone.nature')).toBe(1);
  await undo.click(); await expect.poll(() => state(page, 'st.style.layers.ferry')).toBe(false);
  expect(pageErrors).toEqual([]);
});
