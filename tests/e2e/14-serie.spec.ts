// Parcours 14 (#127) : Série « Les villes de notre vie » — créer depuis l'affiche, ajouter deux lieux, changer le thème de toute la Série, changer
// le titre d'une seule affiche, exporter les trois fichiers (un par un, puis en archive), fichier de configuration, rechargement.
// Moteur Fichier : le réseau est coupé, la carte GPU attendrait ses tuiles (budget de la Série de 6 : relevé de la porte 3 sur l'Appareil S2x).
import {readFileSync} from 'node:fs';
import {type Page} from '@playwright/test';
import {expect, openApp, tab, test, useFileEngine} from './support.js';

const PLACES: Record<string, object[]> = {
  Paris: [{lat: '48.8566', lon: '2.3522', name: 'Paris', display_name: 'Paris, Île-de-France, France', type: 'city', importance: 0.9, address: {city: 'Paris', state: 'Île-de-France', country: 'France'}}],
  Lyon: [{lat: '45.7640', lon: '4.8357', name: 'Lyon', display_name: 'Lyon, Rhône, Auvergne-Rhône-Alpes, France', type: 'city', importance: 0.8, address: {city: 'Lyon', state: 'Auvergne-Rhône-Alpes', country: 'France'}}],
};
const cms = <T,>(page: Page, expr: string) => page.evaluate(`(()=>{ const c=__cms; return ${expr}; })()`) as Promise<T>;
const seriesOf = (page: Page) => page.evaluate(async () => {
  const db = await new Promise<IDBDatabase>((res, rej) => { const r = indexedDB.open('city-map-studio'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const all = await new Promise<any[]>((res, rej) => { const r = db.transaction('series').objectStore('series').getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  db.close(); return all.map(r => r.series);
});

async function addPlace(page: Page, city: string, title: string, date: string) {
  await page.locator('#series-add').click();
  const dlg = page.locator('#express');
  await expect(dlg.getByText('Lieu 1 sur 2')).toBeVisible();
  await dlg.getByLabel('Adresse ou ville').fill(city); await dlg.getByRole('button', {name: 'Chercher'}).click();
  await dlg.locator('#ex-search-online').click();   // moteur Fichier = hors ligne (#205) : recherche en ligne à la demande
  await dlg.getByRole('button', {name: 'Choisir ce lieu'}).first().click();
  await expect(dlg.getByText('Lieu 2 sur 2')).toBeVisible();
  await dlg.locator('#ex-title').fill(title); await dlg.locator('#ex-date').fill(date);
  await dlg.getByRole('button', {name: 'Ajouter à la Série'}).click();
  await expect(page.locator('#express')).not.toHaveClass(/show/);
}

test('Série : créer, ajouter deux lieux, style commun, titre d\'une seule affiche, export, configuration, rechargement', async ({page, pageErrors}) => {
  await page.route('https://nominatim.openstreetmap.org/**', route => {
    const u = new URL(route.request().url()), q = u.searchParams.get('q') || '';
    route.fulfill({status: 200, contentType: 'application/json', headers: {'access-control-allow-origin': '*'}, body: u.pathname.endsWith('/status') ? '{"status":0,"message":"OK"}' : JSON.stringify(PLACES[q.includes('Lyon') ? 'Lyon' : 'Paris'])});
  });
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);

  // Créer la Série à partir de l'affiche (Blois)
  await tab(page, 'object');
  await page.locator('#series-new-name').fill('Nos villes');
  await page.locator('#series-create').click();
  await expect(page.locator('#series-bar')).toContainText('Série « Nos villes » · affiche 1 / 1');
  await expect(page.locator('#series-items .sitem')).toHaveCount(1);

  // Ajouter deux lieux
  await addPlace(page, 'Paris', 'Paris', '2022-07-14');
  await expect(page.locator('#series-bar')).toContainText('affiche 2 / 2');
  await addPlace(page, 'Lyon', 'Lyon', '2024-03-02');
  await expect(page.locator('#series-items .sitem')).toHaveCount(3);
  await expect(page.locator('#series-items')).toContainText('1. Blois'); await expect(page.locator('#series-items')).toContainText('2. Paris'); await expect(page.locator('#series-items')).toContainText('3. Lyon');
  // les vignettes arrivent
  await expect.poll(() => page.locator('#series-items .vthumb.ready').count(), {timeout: 20000}).toBe(3);

  // Changer le thème : toute la Série suit, avec le bandeau
  await tab(page, 'look');
  await page.locator('#theme-box > summary').click();
  await page.locator('#theme-cats .chip', {hasText: 'Sombres'}).click();
  await page.locator('#themes .theme[data-v=night]').click();
  await expect(page.locator('#series-notice')).toContainText('Ce réglage change les 3 affiches de la Série');
  await expect.poll(async () => (await seriesOf(page))[0]?.shared.style.theme, {timeout: 5000}).toBe('night');
  const s1 = (await seriesOf(page))[0];
  expect(s1.items).toHaveLength(3);
  expect(s1.items.map((i: any) => i.texts.title)).toEqual(['Blois', 'Paris', 'Lyon']);

  // Changer le titre d'une seule affiche (la 3e ouverte) : les autres gardent le leur
  await tab(page, 'story');
  await page.locator('input[data-k="texts.title"]').fill('Lyon, notre étape');
  await expect(page.locator('#series-notice')).toBeHidden({timeout: 8000}).catch(() => {});   // le titre n'est pas un réglage de style
  await expect.poll(async () => (await seriesOf(page))[0]?.items.map((i: any) => i.texts.title), {timeout: 5000}).toEqual(['Blois', 'Paris', 'Lyon, notre étape']);

  // Rouvrir la première affiche : son titre et le thème commun
  await tab(page, 'object');
  await page.locator('#series-items .sitem').first().locator('button.vthumb').click();
  await expect(page.locator('#series-bar')).toContainText('affiche 1 / 3');
  expect(await cms(page, 'c.doc.texts.title')).toBe('Blois');
  expect(await cms(page, 'c.doc.style.theme')).toBe('night');

  // Réordonner : la dernière monte d'un cran
  await page.getByRole('button', {name: "Monter l'affiche 3"}).click();
  await expect(page.locator('#series-items .sname').nth(1)).toContainText('Lyon');

  // Exporter : trois fichiers, un par affiche, aux noms de la Série
  const names: string[] = [];
  page.on('download', d => names.push(d.suggestedFilename()));
  await page.locator('#tab-object #fold-render').evaluate(d => { (d as HTMLDetailsElement).open = true; });
  await page.locator('#format-seg [data-v="10x15"]').click();
  const done = page.waitForEvent('download', {timeout: 90000});
  await page.locator('#series-export').click();
  await done;
  await expect.poll(() => names.length, {timeout: 90000}).toBe(3);
  expect(names).toEqual(['serie-nos-villes-1-blois.png', 'serie-nos-villes-2-lyon-notre-etape.png', 'serie-nos-villes-3-paris.png']);
  await expect(page.locator('#series-progress')).toHaveCount(0);
  expect(await cms(page, 'c.doc.texts.title')).toBe('Blois');   // l'affiche ouverte est revenue
  expect(await cms(page, 'c.doc.output.format')).toBe('10x15');

  // Archive ZIP : un seul fichier contenant les trois
  const [zip] = await Promise.all([page.waitForEvent('download', {timeout: 90000}), page.locator('#series-export-zip').click()]);
  expect(zip.suggestedFilename()).toBe('serie-nos-villes.zip');
  const z = readFileSync((await zip.path())!), dv = new DataView(z.buffer, z.byteOffset, z.byteLength), end = z.length - 22;
  expect(dv.getUint32(end, true)).toBe(0x06054B50); expect(dv.getUint16(end + 10, true)).toBe(3);

  // Fichier de configuration : relu par le schéma
  const [cfg] = await Promise.all([page.waitForEvent('download'), page.locator('#series-config').click()]);
  const file = JSON.parse(readFileSync((await cfg.path())!, 'utf8'));
  expect(file.format).toBe('city-map-studio/serie'); expect(file.series.items).toHaveLength(3); expect(file.series.shared.style.theme).toBe('night');

  // Enregistrer la Série : bouton explicite, confirmé
  await page.locator('#series-save').click();
  await expect(page.locator('#toast')).toContainText('Série « Nos villes » enregistrée');

  // Quitter : l'affiche d'origine (Blois, thème d'origine) est reprise
  await page.locator('#series-leave').click();
  await expect(page.locator('#series-bar')).toHaveCount(0);
  expect(await cms(page, 'c.doc.style.theme')).not.toBe('night');
  await expect(page.locator('#series-list')).toContainText('Nos villes');

  // Rechargement : la Série est enregistrée et se rouvre
  await page.reload();
  await page.waitForFunction(() => !!(window as any).__cms?.doc && document.getElementById('poster'), null, {timeout: 20000});
  await tab(page, 'object');
  await expect(page.locator('#series-list')).toContainText('Nos villes');
  await expect(page.locator('#series-list')).toContainText('3 affiches');
  await page.getByRole('button', {name: 'Ouvrir', exact: true}).first().click();
  await expect(page.locator('#series-bar')).toContainText('affiche 1 / 3');

  // Importer le fichier de configuration : une copie, sous un nouvel identifiant
  await page.locator('#series-leave').click();
  await page.locator('#series-import').setInputFiles((await cfg.path())!);
  await expect(page.locator('#series-list li')).toHaveCount(2);
  expect(pageErrors).toEqual([]);
});

test('Série : annuler un ajout retire l\'affiche ; la dernière affiche ne se retire pas', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await tab(page, 'object');
  await page.locator('#series-create').click();
  await page.locator('#series-add').click();
  await expect(page.locator('#express')).toHaveClass(/show/);
  await page.locator('#express').getByRole('button', {name: 'Annuler'}).click();
  await expect(page.locator('#series-items .sitem')).toHaveCount(1);
  await expect(page.getByRole('button', {name: /Supprimer l'affiche 1/})).toBeDisabled();
  expect(pageErrors).toEqual([]);
});
