// Parcours 35 (#182, chantier D) : au premier lancement, le choix explicite « Créer en cinq gestes (Express) » ou « Atelier complet », la palette de
// commandes mise en avant (accueil, puis aide après inactivité, une seule fois) ; un nouvel utilisateur atteint l'export sans ouvrir un groupe replié.
import {expect, openApp, prefs, test, useFileEngine} from './support.js';

test('premier écran : Express ou Atelier complet, palette mise en avant', async ({page, pageErrors}) => {
  await openApp(page, {consent: true});
  const strip = page.locator('#wel-strip');
  await expect(strip).toBeVisible();
  await expect(strip.getByRole('heading', {name: 'Par où commencer ?'})).toBeVisible();
  await expect(strip.getByRole('button', {name: 'Créer en cinq gestes (Express)'})).toBeVisible();
  await expect(strip.getByRole('button', {name: 'Atelier complet'})).toBeVisible();
  await expect(page.locator('#wel-search')).toContainText('loupe');
  // Les deux choix sont visibles sans ouvrir un seul groupe replié
  expect(await page.evaluate(() => [...document.querySelectorAll<HTMLDetailsElement>('#panel details')].filter(d => d.open && d.offsetParent !== null).map(d => d.id))).not.toContain('fold-texts');
  // « Atelier complet » : la proposition se ferme, ne revient plus
  await strip.getByRole('button', {name: 'Atelier complet'}).click();
  await expect(strip).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('cms:welcomed'))).toBe('1');
  await page.reload(); await page.waitForFunction(() => !!(window as any).__cms?.doc && document.getElementById('poster'), null, {timeout: 20000});
  await expect(strip).toBeHidden();
  expect(pageErrors).toEqual([]);
});

const PARIS = [{lat: '48.8584', lon: '2.2945', name: 'Tour Eiffel', display_name: 'Tour Eiffel, Paris, Île-de-France, France', type: 'attraction', importance: 0.8, address: {city: 'Paris', state: 'Île-de-France', country: 'France'}}];

test('critère d\'acceptation : du premier écran à une affiche exportée, sans ouvrir ni refermer un groupe', async ({page, pageErrors}) => {
  await page.route('https://nominatim.openstreetmap.org/**', route => {
    const u = new URL(route.request().url());
    route.fulfill({status: 200, contentType: 'application/json', headers: {'access-control-allow-origin': '*'}, body: u.pathname.endsWith('/status') ? '{"status":0,"message":"OK"}' : JSON.stringify(PARIS)});
  });
  await openApp(page, {consent: true});
  await useFileEngine(page);
  const openGroups = () => page.evaluate(() => [...document.querySelectorAll<HTMLDetailsElement>('details')].filter(d => d.open && !d.matches('[data-more]')).map(d => d.id).sort());   // « Plus de réglages » s'ouvre seul quand une Variante change un réglage avancé (dorure) : ce n'est pas un geste à faire
  const before = await openGroups();
  await page.locator('#wel-strip').getByRole('button', {name: 'Créer en cinq gestes (Express)'}).click();
  const dlg = page.locator('#express');
  await expect(dlg.getByText('Geste 1 sur 5')).toBeVisible();
  await dlg.locator('#ex-stories [data-v="voyage"]').click();
  await dlg.getByLabel('Adresse ou ville').fill('Tour Eiffel');
  await dlg.getByRole('button', {name: 'Chercher'}).click();
  await dlg.locator('#ex-search-online').click();   // moteur Fichier = hors ligne (#205) : recherche en ligne à la demande
  await dlg.getByRole('button', {name: 'Choisir ce lieu'}).first().click();
  await dlg.locator('#ex-title').fill('Paris, notre voyage');
  await dlg.getByRole('button', {name: 'Continuer'}).click();
  await expect.poll(() => dlg.locator('.vthumb.ready').count(), {timeout: 15000}).toBe(9);
  await dlg.locator('.vthumb').nth(1).click();
  const [download] = await Promise.all([page.waitForEvent('download', {timeout: 60000}), dlg.getByRole('button', {name: 'Exporter l’affiche'}).click()]);
  expect(download.suggestedFilename()).toMatch(/paris.*\.(png|pdf)$/i);
  expect(await openGroups(), 'aucun groupe ouvert ou refermé pendant le parcours').toEqual(before);
  expect(pageErrors).toEqual([]);
});

test('aide après inactivité : la palette est rappelée une seule fois', async ({page, pageErrors}) => {
  await prefs(page, {consent: true, welcomed: true});
  await page.clock.install();
  await page.goto('/index.html?test');
  await page.waitForFunction(() => !!(window as any).__cms?.doc && document.getElementById('poster'), null, {timeout: 20000});
  await expect(page.locator('#toast')).not.toHaveClass(/show/);
  await page.clock.fastForward(95_000);
  await expect(page.locator('#toast')).toContainText(/Astuce : .*retrouve n.importe quel réglage/);
  expect(await page.evaluate(() => localStorage.getItem('cms:hint:cmdk'))).toBe('1');
  // Une seule fois : plus de rappel après un nouveau délai d'inactivité
  await page.evaluate(() => { document.getElementById('toast')!.textContent = ''; });
  await page.clock.fastForward(200_000);
  await expect(page.locator('#toast')).not.toContainText('Astuce');
  expect(pageErrors).toEqual([]);
});

test('aide après inactivité : jamais si la palette a déjà servi', async ({page, pageErrors}) => {
  await prefs(page, {consent: true, welcomed: true});
  await page.clock.install();
  await page.goto('/index.html?test');
  await page.waitForFunction(() => !!(window as any).__cms?.doc && document.getElementById('poster'), null, {timeout: 20000});
  await page.keyboard.press('Control+k');
  await expect(page.locator('#cmdk')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.clock.fastForward(200_000);
  await expect(page.locator('#toast')).not.toContainText('Astuce');
  expect(pageErrors).toEqual([]);
});
