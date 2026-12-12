// Parcours 13 (#127) : Variantes — grille 3 × 3 en tête de L'allure, adoption en une étape annulable, nouveau tirage, 9 vignettes dans le budget
// du Chromium de test, aucune tâche longue ; puis Express (cinq gestes jusqu'à l'export, le premier étant l'histoire). Moteur Fichier : le réseau est coupé, la carte GPU
// attendrait ses tuiles (elle se mesure sur l'Appareil S2x, porte 3).
// Numérotation : l'issue parlait du « parcours 11 » ; 11 et 12 existent déjà (accessibilité, fenêtres), d'où 13 et 14.
import {expect, openApp, tab, test, useFileEngine} from './support.js';

type Cms = {variantsGrid: {state: {value: string}; variants: {value: {id: string; label: string; needsOwnMap: boolean}[]}; seed: {value: number}}; lastGrid: {stats: {thumbs: number; totalMs: number; firstMs: number} | null}};
const grid = (page: import('@playwright/test').Page) => page.locator('#variants-grid .vthumb');
const readyCount = (page: import('@playwright/test').Page) => page.locator('#variants-grid .vthumb.ready').count();

test('Variantes : grille, adoption annulable, nouveau tirage', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await tab(page, 'look');
  await expect(page.locator('#fold-inspire > summary')).toContainText('Inspirez-moi');
  await expect(page.locator('#insp-tb-variants')).toHaveAttribute('aria-selected', 'true');
  await expect(grid(page)).toHaveCount(9);
  // Les neuf vignettes arrivent, chacune avec un nom accessible
  await expect.poll(() => readyCount(page), {timeout: 15000}).toBe(9);
  const labels = await grid(page).evaluateAll(els => els.map(e => e.getAttribute('aria-label')));
  labels.forEach((l, i) => expect(l).toMatch(new RegExp(`^Variante ${i + 1} : .+`)));
  expect(new Set(labels).size).toBe(9);

  // Budget : 9 vignettes dans le Chromium de test (moteur Fichier) ; 2,5 s au plus en CI, entériné par #139 (la première vignette en 0,5 s se mesure sur l'Appareil S2x)
  const stats = await page.evaluate(() => (window as unknown as {__cms: Cms}).__cms.lastGrid.stats);
  expect(stats?.thumbs).toBe(9);
  expect(stats!.totalMs).toBeLessThanOrEqual(2500);

  // Navigation au clavier dans la grille
  await grid(page).nth(0).focus();
  await page.keyboard.press('ArrowRight'); await expect(grid(page).nth(1)).toBeFocused();
  await page.keyboard.press('ArrowDown'); await expect(grid(page).nth(4)).toBeFocused();
  await page.keyboard.press('End'); await expect(grid(page).nth(8)).toBeFocused();
  await page.keyboard.press('Home'); await expect(grid(page).nth(0)).toBeFocused();

  // Adopter : une seule étape d'historique, annulable
  const before = await page.evaluate(() => JSON.stringify((window as any).__cms.doc.style));
  await grid(page).nth(2).click();
  const after = await page.evaluate(() => JSON.stringify((window as any).__cms.doc.style));
  expect(after).not.toBe(before);
  // texte et lieu intacts
  expect(await page.evaluate(() => (window as any).__cms.doc.texts.title)).toBe('Blois');
  const undo = page.getByRole('button', {name: /Annuler/}).first();
  await undo.click();
  expect(await page.evaluate(() => JSON.stringify((window as any).__cms.doc.style))).toBe(before);   // une seule annulation suffit

  // La grille se renouvelle autour du document ; « Autres variantes » donne un autre tirage
  await expect.poll(() => readyCount(page), {timeout: 15000}).toBe(9);
  const first = await grid(page).evaluateAll(els => els.map(e => e.getAttribute('aria-label')));
  await page.getByRole('button', {name: 'Autres variantes'}).click();
  await expect.poll(async () => (await grid(page).evaluateAll(els => els.map(e => e.getAttribute('aria-label')))).join('|'), {timeout: 15000}).not.toBe(first.join('|'));
  await expect.poll(() => readyCount(page), {timeout: 15000}).toBe(9);
  expect(pageErrors).toEqual([]);
});

test('Variantes : aucune tâche longue sur la page pendant le calcul de la grille', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await page.evaluate(() => { (window as any).__long = []; new PerformanceObserver(l => { for (const e of l.getEntries()) (window as any).__long.push(Math.round(e.duration)); }).observe({type: 'longtask'}); });
  await tab(page, 'look');
  await expect.poll(() => readyCount(page), {timeout: 15000}).toBe(9);
  await page.waitForTimeout(300);
  const long = await page.evaluate(() => (window as any).__long as number[]);
  expect(Math.max(0, ...long), 'tâches longues (ms)').toBeLessThanOrEqual(120);
  expect(pageErrors).toEqual([]);
});

// ---------- Express : cinq gestes ----------
const PARIS = [{lat: '48.8584', lon: '2.2945', name: 'Tour Eiffel', display_name: 'Tour Eiffel, Paris, Île-de-France, France', type: 'attraction', importance: 0.8, address: {city: 'Paris', state: 'Île-de-France', country: 'France'}}];

test('Express : histoire, lieu, date et titre, une Variante, export en cinq gestes', async ({page, pageErrors}) => {
  await page.route('https://nominatim.openstreetmap.org/**', route => {
    const u = new URL(route.request().url());
    route.fulfill({status: 200, contentType: 'application/json', headers: {'access-control-allow-origin': '*'}, body: u.pathname.endsWith('/status') ? '{"status":0,"message":"OK"}' : JSON.stringify(PARIS)});
  });
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await page.getByRole('button', {name: 'Créer en cinq gestes'}).click();
  const dlg = page.locator('#express');
  await expect(dlg).toBeVisible();
  await expect(dlg.getByText('Geste 1 sur 5')).toBeVisible();

  // 1. histoire : un toucher applique textes et ambiance (une étape annulable) puis le lieu s'affiche
  await dlg.locator('#ex-stories [data-v="voyage"]').click();
  expect(await page.evaluate(() => (window as any).__cms.doc.texts.dedication)).toBe('Le voyage d\'une vie');
  expect(await page.evaluate(() => (window as any).__cms.doc.style.theme)).toBe('terracotta');
  await expect(dlg.getByText('Geste 2 sur 5')).toBeVisible();

  // 2. lieu : recherche puis choix ; le titre suit la ville
  await dlg.getByLabel('Adresse ou ville').fill('Tour Eiffel');
  await dlg.getByRole('button', {name: 'Chercher'}).click();
  await dlg.locator('#ex-search-online').click();   // moteur Fichier = hors ligne (#205) : recherche en ligne à la demande
  await dlg.getByRole('button', {name: 'Choisir ce lieu'}).first().click();
  await expect(dlg.getByText('Geste 3 sur 5')).toBeVisible();
  expect(await page.evaluate(() => (window as any).__cms.doc.texts.title)).toBe('Paris');

  // 3. date et titre
  await dlg.locator('#ex-title').fill('Paris, notre voyage');
  await dlg.locator('#ex-date').fill('2024-06-01');
  expect(await page.evaluate(() => (window as any).__cms.doc.texts.title)).toBe('Paris, notre voyage');
  expect(await page.evaluate(() => (window as any).__cms.doc.texts.date)).toBe('Le 1er juin 2024');
  await dlg.getByRole('button', {name: 'Continuer'}).click();

  // 4. une Variante : grille plein écran, un toucher adopte
  await expect(dlg.getByText('Geste 4 sur 5')).toBeVisible();
  await expect.poll(() => dlg.locator('.vthumb.ready').count(), {timeout: 15000}).toBe(9);
  const before = await page.evaluate(() => JSON.stringify((window as any).__cms.doc.style));
  await dlg.locator('.vthumb').nth(1).click();
  expect(await page.evaluate(() => JSON.stringify((window as any).__cms.doc.style))).not.toBe(before);

  // 5. export : 10 × 15 en PNG
  await expect(dlg.getByText('Geste 5 sur 5')).toBeVisible();
  await dlg.locator('#ex-format [data-v="10x15"]').click();
  await dlg.locator('#ex-boost [data-v="medium"]').click();   // renfort pour l'impression maison : le choix est enregistré et l'export part avec
  expect(await page.evaluate(() => (window as any).__cms.doc.output.boost)).toBe('medium');
  const [download] = await Promise.all([page.waitForEvent('download', {timeout: 60000}), dlg.getByRole('button', {name: 'Exporter l’affiche'}).click()]);
  expect(download.suggestedFilename()).toMatch(/paris.*10x15.*\.png$/i);
  await expect(page.locator('#express')).not.toHaveClass(/show/);
  expect(pageErrors).toEqual([]);
});

test('Express : « Plus tard » ramène au parcours complet sans rien perdre', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await page.getByRole('button', {name: 'Créer en cinq gestes'}).click();
  const dlg = page.locator('#express');
  await expect(dlg.locator('#ex-stories button')).toHaveCount(10);   // geste 1 : les 9 histoires et « Mes textes seuls »
  const before = await page.evaluate(() => { const d = (window as any).__cms.doc; return JSON.stringify([d.kind, d.texts, d.style.theme, d.style.layout]); });
  await dlg.getByRole('button', {name: 'Passer'}).click();   // l'histoire est ignorable : rien ne change
  await expect(dlg.getByText('Geste 2 sur 5')).toBeVisible();
  expect(await page.evaluate(() => { const d = (window as any).__cms.doc; return JSON.stringify([d.kind, d.texts, d.style.theme, d.style.layout]); })).toBe(before);
  await dlg.getByRole('button', {name: 'Garder le lieu actuel'}).click();
  await dlg.locator('#ex-title').fill('Mon titre');
  await dlg.getByRole('button', {name: 'Plus tard'}).click();
  await expect(page.locator('#express')).not.toHaveClass(/show/);
  expect(await page.evaluate(() => (window as any).__cms.doc.texts.title)).toBe('Mon titre');   // rien n'est perdu
  await expect(page.getByRole('tab', {name: 'L’histoire'})).toBeVisible();
  // Échap ferme aussi
  await page.getByRole('button', {name: 'Créer en cinq gestes'}).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#express')).not.toHaveClass(/show/);
  expect(pageErrors).toEqual([]);
});

test('Inspirez-moi, ambiances, villes et lieu de rencontre se replient ; seules trois villes sont proposées', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  // L'allure : « Réglages de l'allure » (#151) est replié par défaut ; Inspirez-moi et Ambiances sont ouvertes par défaut ; repliées, elles se masquent et la grille ne se calcule plus
  await page.getByRole('tab', {name: 'L’allure'}).click();
  await expect(page.locator('#fold-look-core')).toHaveJSProperty('open', false);
  await expect(page.locator('#fold-inspire')).toHaveJSProperty('open', true);
  await page.locator('#fold-look-core > summary').click();
  for (const id of ['fold-inspire', 'fold-ambiances']) await expect(page.locator(`#${id}`)).toHaveJSProperty('open', true);
  await expect.poll(() => readyCount(page), {timeout: 15000}).toBe(9);
  await page.locator('#fold-ambiances > summary').click();
  await expect(page.locator('#ambiances')).toBeHidden();
  await page.locator('#fold-inspire > summary').click();
  await expect(page.locator('#variants-grid')).toBeHidden();
  // Le repli est mémorisé par appareil (écrit à l'événement « toggle », asynchrone : attendre avant de recharger)
  await expect.poll(() => page.evaluate(() => [localStorage.getItem('cms:fold:fold-ambiances'), localStorage.getItem('cms:fold:fold-inspire')])).toEqual(['0', '0']);
  await page.reload(); await page.waitForFunction(() => !!(window as any).__cms?.doc && document.getElementById('poster'), null, {timeout: 20000});
  await page.getByRole('tab', {name: 'L’allure'}).click();
  await expect(page.locator('#fold-look-core')).toHaveJSProperty('open', true);   // ouvert par l'utilisateur : mémorisé
  await expect(page.locator('#fold-ambiances')).toHaveJSProperty('open', false);
  await expect(page.locator('#fold-inspire')).toHaveJSProperty('open', false);
  // Le lieu : villes et cadrage regroupés, lieu de rencontre repliable
  await page.getByRole('tab', {name: 'Le lieu'}).click();
  const cities = page.locator('#fold-cities');
  await expect(cities).toHaveJSProperty('open', true);
  await expect(cities.locator('#presets .chip')).toHaveText(['Blois · Loire', 'Périgueux · Isle', 'Fontainebleau · Forêt']);
  await expect(cities.locator('#zoom')).toBeVisible();   // le cadrage est dans le même groupe
  await page.locator('#fold-meeting > summary').click();
  await expect(page.locator('#marker-text')).toBeHidden();
  await cities.locator('#presets .chip', {hasText: 'Fontainebleau'}).click();
  expect(await page.evaluate(() => (window as any).__cms.doc.texts.title)).toBe('Fontainebleau');
  await page.locator('#fold-cities > summary').click();
  await expect(page.locator('#presets')).toBeHidden();
  expect(pageErrors).toEqual([]);
});
