// Parcours 13 (#127) : Variantes — grille 3 × 3 en tête de L'allure, adoption en une étape annulable, nouveau tirage, 9 vignettes dans le budget
// du Chromium de test, aucune tâche longue ; puis Express (quatre gestes jusqu'à l'export). Moteur Fichier : le réseau est coupé, la carte GPU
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
  await expect(page.getByRole('heading', {name: 'Variantes'})).toBeVisible();
  await expect(grid(page)).toHaveCount(9);
  // Les neuf vignettes arrivent, chacune avec un nom accessible
  await expect.poll(() => readyCount(page), {timeout: 15000}).toBe(9);
  const labels = await grid(page).evaluateAll(els => els.map(e => e.getAttribute('aria-label')));
  labels.forEach((l, i) => expect(l).toMatch(new RegExp(`^Variante ${i + 1} : .+`)));
  expect(new Set(labels).size).toBe(9);

  // Budget : 9 vignettes dans le Chromium de test (moteur Fichier)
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
