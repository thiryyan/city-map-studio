// Parcours 29 (#167) : recettes de style — enregistrer l'allure, l'appliquer sans toucher au lieu ni aux textes, comparer avant / après, annuler,
// lien #s=, fichier .cms-style.json, magasin IndexedDB. La section est repliée et son module chargé à la demande. Moteur Fichier, aucun réseau tiers.
import {expect, openApp, tab, test, useFileEngine} from './support.js';

test('recettes de style : enregistrer, appliquer, comparer, annuler, lien, fichier', async ({page, external, pageErrors}) => {
  // Presse-papiers simulé (le vrai est partagé entre les parcours qui tournent en parallèle)
  await page.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', {value: {writeText: async (t: string) => { (window as any).__clip = t; }, readText: async () => (window as any).__clip || ''}, configurable: true}); });
  const chunks: string[] = [];
  page.on('request', r => { if (/\/js\/chunk\./.test(r.url())) chunks.push(r.url()); });
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const st = <T,>(expr: string) => page.evaluate(`(()=>{const st=__cms.doc; return ${expr}})()`) as Promise<T>;
  const hosts0 = external.length;
  await tab(page, 'look', {folded: true});
  const fold = page.locator('#fold-recipes'); await expect(fold).toBeVisible(); await expect(fold).not.toHaveAttribute('open', '');
  const before = chunks.length;
  await fold.locator('summary').click();
  await expect(page.locator('#recipe-name')).toBeVisible();
  expect(chunks.length, 'module des recettes chargé à l\'ouverture').toBeGreaterThan(before);
  await expect(page.locator('#recipes-empty')).toBeVisible();
  await page.evaluate(() => document.querySelectorAll<HTMLDetailsElement>('#fold-look-core, #fold-look-core details').forEach(d => { d.open = true; }));   // ambiances

  // Une allure : ambiance Nuit, format A3 ; des données personnelles ailleurs
  await page.locator('#ambiances [data-v=nuit]').click();
  await expect.poll(() => st('st.style.theme')).toBe('neon');
  await page.evaluate(() => (window as any).__cms.setFormat('a3'));
  await expect.poll(() => st('st.output.format')).toBe('a3');
  await tab(page, 'story'); await page.locator('input[data-k="texts.title"]').fill('Paris');
  await tab(page, 'look', {folded: true}); await expect(page.locator('#recipe-name')).toBeVisible();
  await page.locator('#recipe-name').fill('Nuit en A3'); await page.locator('#btn-recipe-save').click();
  await expect(page.locator('#recipes-list li')).toHaveCount(1); await expect(page.locator('#recipes-list')).toContainText('Nuit en A3');
  await expect(page.locator('#recipes-list img')).toHaveAttribute('src', /^data:image\/jpeg;base64,/);   // vignette rendue sur l'affiche de Blois
  const stored = await page.evaluate(() => new Promise<any[]>(r => { const q = indexedDB.open('city-map-studio'); q.onsuccess = () => { const d = q.result, g = d.transaction('recipes', 'readonly').objectStore('recipes').getAll(); g.onsuccess = () => { d.close(); r(g.result); }; }; }));
  expect(stored).toHaveLength(1); expect(Object.keys(stored[0].recipe).sort()).toEqual(['kind', 'output', 'style']);
  expect(JSON.stringify(stored[0])).not.toContain('Paris');   // jamais de texte dans une recette

  // Autre allure, autre titre : la recette ne rend que l'allure et le format
  await page.locator('#ambiances [data-v=souvenir]').click();
  await expect.poll(() => st('st.style.theme')).not.toBe('neon');
  await page.evaluate(() => (window as any).__cms.setFormat('a4'));
  await tab(page, 'story'); await page.locator('input[data-k="texts.title"]').fill('Tours'); await page.waitForTimeout(1700);
  await tab(page, 'look', {folded: true});
  await page.getByRole('button', {name: 'Appliquer la recette « Nuit en A3 »'}).click();
  await expect.poll(() => st('st.style.theme')).toBe('neon');
  expect(await st('st.output.format')).toBe('a3'); expect(await st('st.texts.title')).toBe('Tours');   // le titre ne bouge pas
  await expect(page.locator('#btn-compare')).toBeVisible();   // « Comparer » montre l'avant (format compris)
  await page.waitForTimeout(1700);
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'}).click();   // une seule étape d'historique
  await expect.poll(() => st('st.style.theme')).not.toBe('neon');
  expect(await st('st.output.format')).toBe('a4');

  // Lien #s= : court, sans donnée personnelle ; ouvert, il applique l'allure
  await page.getByRole('button', {name: /^Copier le lien de « Nuit en A3 »/}).click();
  await expect(page.locator('#toast')).toContainText('Lien de la recette');
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(url).toMatch(/#s=[zj][A-Za-z0-9_-]+$/); expect(url.split('#s=')[1].length).toBeLessThan(400);
  expect(external.length, 'enregistrer, appliquer et copier un lien ne contactent aucun service').toBe(hosts0);
  await page.waitForTimeout(700);
  await page.goto('about:blank'); await page.goto(url);   // nouvelle ouverture : le lien se lit au démarrage
  await page.waitForFunction(() => !!(window as any).__cms?.doc && document.getElementById('poster'), null, {timeout: 20000});
  await expect.poll(() => st('st.style.theme')).toBe('neon'); expect(await st('st.texts.title')).toBe('Tours');
  expect(await page.evaluate(() => location.hash), 'le lien est consommé').toBe('');

  // Fichier .cms-style.json : téléchargé, relu
  await useFileEngine(page); await tab(page, 'look', {folded: true});
  await page.evaluate(() => { (document.getElementById('fold-recipes') as HTMLDetailsElement).open = true; });   // état déplié mémorisé
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', {name: /^Télécharger « Nuit en A3 »/}).click()]);
  expect(dl.suggestedFilename()).toMatch(/\.cms-style\.json$/);
  const file = JSON.parse(await (await import('node:fs/promises')).readFile((await dl.path())!, 'utf8'));
  expect(file).toMatchObject({format: 'city-map-studio/style', version: 1, name: 'Nuit en A3'}); expect(file.style.theme).toBe('neon'); expect(file.output.format).toBe('a3');
  expect(JSON.stringify(file)).not.toMatch(/Paris|Tours|places|texts|"qr"|wave/);
  await page.locator('#ambiances [data-v=souvenir]').click(); await expect.poll(() => st('st.style.theme')).not.toBe('neon');
  await page.locator('#recipe-in').setInputFiles({name: 'autre.cms-style.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({...file, name: 'Importée'}))});
  await expect.poll(() => st('st.style.theme')).toBe('neon');
  await expect(page.locator('#recipes-list')).toContainText('Importée');

  // Supprimer (confirmation)
  await page.getByRole('button', {name: 'Supprimer « Importée »'}).click(); await page.getByRole('button', {name: 'Supprimer « Importée »'}).click();
  await expect(page.locator('#recipes-list')).not.toContainText('Importée');
  expect(pageErrors).toEqual([]);
});
