// Parcours 2 : recherche et lieu, gestes sur la carte (Lecture, puis Modification : glisser, zoomer, poser le repère).
import {BLOIS, expect, openApp, tab, test, useFileEngine, intentOf, setIntent} from './support.js';

const PARIS = [{lat: '48.8582599', lon: '2.2945006', name: 'Tour Eiffel', display_name: 'Tour Eiffel, Paris, France', type: 'attraction', importance: 0.9}];

test('recherche d\'un lieu : résultats, choix, repère et centre déplacés', async ({page, pageErrors}) => {
  await page.addInitScript(() => { (window as any).__cmsTestConfig = {geoTimeout: 3000, geoRetry: 300, geoInterval: 100}; });
  const queries: string[] = [];
  await page.route('https://nominatim.openstreetmap.org/**', route => {
    const u = new URL(route.request().url()); queries.push(u.searchParams.get('q') || u.pathname);
    const body = u.pathname.endsWith('/status') ? '{"status":0,"message":"OK"}' : JSON.stringify(u.searchParams.get('q')?.includes('Eiffel') ? PARIS : BLOIS);
    return route.fulfill({status: 200, contentType: 'application/json', headers: {'Access-Control-Allow-Origin': '*'}, body});
  });
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await tab(page, 'place');
  await page.getByRole('searchbox', {name: 'Adresse ou ville'}).fill('Tour Eiffel'); await page.getByRole('searchbox', {name: 'Adresse ou ville'}).press('Enter');
  await page.locator('#btn-search-online').click();   // moteur Fichier = hors ligne (#205) : la recherche en ligne se demande à part
  const first = page.locator('#results .res button').first();
  await expect(first).toBeVisible();
  await expect(page.locator('#results')).toContainText('Tour Eiffel');
  expect(queries.filter(q => q.includes('Eiffel'))).toHaveLength(1);
  await first.click();
  await expect(page.locator('#marker-text b')).toHaveText(/Tour Eiffel/);   // le lieu choisi est nommé, sans resynchronisation explicite
  await expect.poll(() => page.evaluate(() => { const m = (window as any).__cms.doc.places.marker; return [m.lat, m.lon]; })).toEqual([48.8582599, 2.2945006]);
  expect(await page.evaluate(() => (window as any).__cms.doc.places.center.lat)).toBeCloseTo(48.8582599, 3);
  // Le titre suit le lieu choisi
  expect(await page.evaluate(() => (window as any).__cms.doc.texts.title.toLowerCase())).toContain('tour eiffel'.split(' ')[0]);

  // Cadrage et style du repère (composants de l'étape) : zoom au curseur, remplissage, taille
  await page.locator('#zoom').fill('15');
  await expect.poll(() => page.evaluate(() => (window as any).__cms.doc.places.zoom)).toBe(15);
  await expect(page.locator('#out-zoom')).toHaveText('15.0');
  await page.getByRole('button', {name: 'Contour', exact: true}).click();
  await expect.poll(() => page.evaluate(() => (window as any).__cms.doc.style.markerFill)).toBe(false);
  await expect(page.getByRole('button', {name: 'Contour', exact: true})).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#slider-msize').fill('120');
  await expect.poll(() => page.evaluate(() => (window as any).__cms.doc.style.markerSize)).toBe(120);
  expect(pageErrors).toEqual([]);
});

test('gestes : Lecture protégée, Modification, glisser, zoomer, poser le repère', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const st = (expr: string) => page.evaluate(`(()=>{const st=__cms.doc; return ${expr}})()`);
  // Lecture : le verrou couvre l'affiche ; un glissement ne déplace rien
  await expect(page.locator('#shield')).toBeVisible(); expect(await intentOf(page)).toBeNull();
  await expect(page.locator('#btn-edit-text')).toHaveText('Modifier');
  const c0 = await st('JSON.stringify(st.places.center)'), z0 = await st('st.places.zoom');
  // Modification : la carte est choisie d'office (aucun sélecteur « Que déplacer ? »), verrou levé
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^(Modifier|Terminer)/}).tap();
  await expect(page.locator('#btn-edit-text')).toHaveText('Terminer'); await expect(page.locator('#shield')).toBeHidden(); expect(await intentOf(page)).toBe('map');
  await expect(page.locator('#intent-bar, #intent-seg')).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).__cms.editIntent.available())).toEqual(['map', 'mark', 'draw']);
  // Glisser avec la souris sur la fenêtre de la carte : le centre bouge
  const slot = (await page.locator('#slot').boundingBox())!, cx = slot.x + slot.width / 2, cy = slot.y + slot.height / 2;
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 60, cy + 40, {steps: 8}); await page.mouse.up();
  await expect.poll(() => st('JSON.stringify(st.places.center)')).not.toBe(c0);
  // Zoom à la molette sur la carte (le pincement des deux doigts est vérifié sur l'image, parcours 5)
  await page.mouse.move(cx, cy); await page.mouse.wheel(0, -400);
  await expect.poll(() => st('st.places.zoom')).toBeGreaterThan(z0 as number);
  // Repère : « Placer le repère » (menu du repère, au toucher), puis toucher la carte le pose ; la Modification reste ouverte, retour à « Carte »
  const m0 = await st('JSON.stringify(st.places.marker)');
  await setIntent(page, 'mark');
  await page.mouse.click(slot.x + slot.width * 0.3, slot.y + slot.height * 0.3);
  await expect.poll(() => st('JSON.stringify(st.places.marker)')).not.toBe(m0);
  expect(await page.evaluate(() => { const u = (window as any).__cms.ui; return [u.framing, u.placing]; })).toEqual([true, false]);
  // Terminer : retour en Lecture
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^(Modifier|Terminer)/}).tap();
  await expect(page.locator('#shield')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

// Mode Modifier et placement du repère sur mobile (#131) : la barre des étapes sort du flux (hors du clavier), la hauteur du panneau ne la compte plus ;
// elle revient en quittant le mode, avec le focus sur l'étape affichée. Deux colonnes (ordinateur) : rien ne change.
test('Modifier et placement du repère : la barre des étapes est masquée sur mobile, rendue ensuite', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const edit = () => page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^(Modifier|Terminer)/});
  const sheetH = () => page.evaluate(() => parseFloat(document.documentElement.style.getPropertyValue('--sheetH')));
  const stepbarH = (await page.locator('#tabs').boundingBox())!.height, halfH = await sheetH();
  expect(stepbarH).toBeGreaterThan(20);
  // Modifier : barre des étapes retirée du flux, panneau réduit sans elle
  await edit().tap();
  await expect(page.locator('#app')).toHaveClass(/compact/);
  await expect(page.locator('#tabs')).toBeHidden(); await expect(page.getByRole('tab', {name: 'L’allure'})).toHaveCount(0);   // hors de l'arbre d'accessibilité : pas atteignable au clavier
  expect(await intentOf(page)).toBe('map');
  const peekEdit = await sheetH();
  expect(peekEdit).toBeLessThan(halfH);
  // Terminer : la barre revient, le panneau reprend son cran, le focus est sur l'étape affichée
  await edit().tap();
  await expect(page.locator('#app')).not.toHaveClass(/compact/);
  await expect(page.locator('#tabs')).toBeVisible();
  expect(await sheetH()).toBeCloseTo(halfH, 0);
  await expect(page.locator('#tabs .on')).toBeFocused();
  // Placement du repère : même règle
  await page.getByRole('tab', {name: 'Le lieu'}).tap();
  await page.locator('#btn-place2').tap();
  await expect(page.locator('#app')).toHaveClass(/compact/); await expect(page.locator('#tabs')).toBeHidden();
  await expect(page.locator('#place-hint')).toBeVisible();
  const slot = (await page.locator('#slot').boundingBox())!;
  await page.mouse.click(slot.x + slot.width * 0.4, slot.y + slot.height * 0.4);
  await expect(page.locator('#app')).not.toHaveClass(/compact/); await expect(page.locator('#tabs')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('Modifier en deux colonnes (ordinateur) : la barre des étapes reste affichée', async ({page, pageErrors}) => {
  await page.setViewportSize({width: 1100, height: 760});
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^(Modifier|Terminer)/}).click();
  await expect(page.locator('#btn-edit-text')).toHaveText('Terminer');
  await expect(page.locator('#app')).not.toHaveClass(/compact/);
  await expect(page.locator('#tabs')).toBeVisible();
  expect(pageErrors).toEqual([]);
});
