// Parcours 59 (#193) : Mes affiches, mise à jour d'une affiche existante : Enregistrer / Enregistrer sous / Abandonner les modifications, remplacement par
// l'affiche en cours (annulable), actions de la liste, corbeille, fichier d'affiche (export, import avec choix, sélection).
import {readFileSync} from 'node:fs';
import type {Page} from '@playwright/test';
import {expect, openApp, settled, tab, test, useFileEngine} from './support.js';

const NAME = /^Nom de l.affiche à enregistrer/;
const items = (page: Page) => page.getByRole('list', {name: 'Affiches enregistrées'}).getByRole('listitem');
const title = (page: Page) => page.evaluate(() => (window as any).__cms.doc.texts.title as string);
const setTitle = async (page: Page, t: string) => { await tab(page, 'story'); await page.locator('input[data-k="texts.title"]').fill(t); await tab(page, 'object'); };
async function start(page: Page) {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page); await settled(page); await tab(page, 'object');
}
/** Première sauvegarde (affiche sans nom) */
async function saveFirst(page: Page, name: string) { await page.getByRole('textbox', {name: NAME}).fill(name); await page.getByRole('button', {name: 'Enregistrer', exact: true}).click(); await expect(items(page)).toHaveCount(1); }
/** Copie de l'affiche ouverte sous un autre nom : elle devient l'affiche ouverte */
async function saveAs(page: Page, name: string) {
  await page.getByRole('button', {name: 'Enregistrer sous…'}).click();
  await page.getByRole('textbox', {name: NAME}).fill(name); await page.getByRole('button', {name: 'Créer la copie'}).click();
  await expect(page.locator('#open-state')).toContainText(name);
}
const menu = async (page: Page, name: string, action: string) => {
  const li = page.locator('#saves-list li', {has: page.locator('b', {hasText: new RegExp(`^${name}$`)})});
  await li.getByRole('button', {name: /^Autres actions/}).click(); await li.getByRole('button', {name: action}).click(); return li;
};
const download = async (page: Page, click: () => Promise<void>) => {
  const [d] = await Promise.all([page.waitForEvent('download'), click()]);
  return {path: (await d.path())!, json: JSON.parse(readFileSync((await d.path())!, 'utf8'))};
};

test('Enregistrer met à jour l\'affiche ouverte sans ressaisir son nom ; Abandonner les modifications revient à la dernière version enregistrée, annulable', async ({page, pageErrors}) => {
  await start(page);
  await expect(page.locator('#open-state')).toContainText('pas encore enregistrée');
  await expect(page.getByRole('button', {name: 'Enregistrer sous…'})).toHaveCount(0);   // sans nom : un seul « Enregistrer »
  await saveFirst(page, 'Alpha');
  await expect(page.locator('#open-state')).toContainText('à jour');
  await expect(page.getByRole('button', {name: 'Abandonner les modifications'})).toBeDisabled();
  await setTitle(page, 'Autre');
  await expect(page.locator('#open-state')).toContainText('modifications non enregistrées');
  await expect(page.locator('#saves-list li.isopen')).toContainText('modifiée');
  await page.getByRole('button', {name: 'Abandonner les modifications'}).click();
  await expect.poll(() => title(page)).toBe('Blois');
  await expect(page.locator('#open-state')).toContainText('à jour');
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'}).click();   // abandonner les modifications est une étape de l'historique
  await expect.poll(() => title(page)).toBe('Autre');
  await page.getByRole('button', {name: 'Enregistrer', exact: true}).click();
  await expect(page.locator('#open-state')).toContainText('à jour');
  await expect(items(page)).toHaveCount(1);
  // Enregistrer sous le nom de l'affiche ouverte : refusé, une copie demande un autre nom
  await page.getByRole('button', {name: 'Enregistrer sous…'}).click();
  await page.getByRole('textbox', {name: NAME}).fill('alpha'); await page.getByRole('button', {name: 'Créer la copie'}).click();
  await expect(items(page)).toHaveCount(1);
  expect(pageErrors).toEqual([]);
});

test('Remplacer une affiche par l\'affiche en cours : confirmation avec les vignettes, puis Annuler remet tout comme avant', async ({page, pageErrors}) => {
  await start(page);
  await saveFirst(page, 'Alpha'); await saveAs(page, 'Beta');   // Beta est ouverte, Alpha reste telle qu'enregistrée (Blois)
  await setTitle(page, 'Paris');
  await expect(page.locator('#open-state')).toContainText('modifications non enregistrées');
  const li = await menu(page, 'Alpha', 'Remplacer par l\'affiche en cours');
  await expect(li.getByRole('alertdialog')).toBeVisible();
  await expect(li.getByRole('alertdialog').locator('img')).toHaveCount(2);   // avant → après
  await li.getByRole('button', {name: 'Annuler'}).click();
  await expect(li.getByRole('alertdialog')).toHaveCount(0);
  await menu(page, 'Alpha', 'Remplacer par l\'affiche en cours'); await li.getByRole('button', {name: 'Remplacer', exact: true}).click();
  await expect(page.locator('#open-state')).toContainText('Alpha');   // Alpha est devenue l'affiche ouverte, à jour
  await expect(page.locator('#open-state')).toContainText('à jour');
  expect(await title(page)).toBe('Paris');
  await expect(items(page)).toHaveCount(2);
  // « Annuler » du message : Beta redevient l'affiche ouverte avec ses modifications, Alpha retrouve son contenu
  await page.locator('#toast button').click();
  await expect(page.locator('#open-state')).toContainText('Beta');
  await expect.poll(() => title(page)).toBe('Paris');
  await page.getByRole('button', {name: 'Ouvrir « Alpha »'}).click();
  await expect.poll(() => title(page)).toBe('Blois');
  expect(pageErrors).toEqual([]);
});

test('Liste : renommer, dupliquer, rechercher, trier ; corbeille : remettre, vider (deux appuis)', async ({page, pageErrors}) => {
  await start(page);
  await saveFirst(page, 'Alpha'); await saveAs(page, 'Beta'); await saveAs(page, 'Gamma'); await saveAs(page, 'Delta');
  await expect(items(page)).toHaveCount(4);
  await page.getByRole('searchbox', {name: 'Rechercher une affiche'}).fill('gam');
  await expect(items(page)).toHaveCount(1); await expect(items(page).first()).toContainText('Gamma');
  await page.getByRole('searchbox', {name: 'Rechercher une affiche'}).fill('zzz'); await expect(page.locator('#saves-none')).toBeVisible();
  await page.getByRole('searchbox', {name: 'Rechercher une affiche'}).fill('');
  await page.getByLabel('Trier les affiches').selectOption('name');
  await expect(items(page).first()).toContainText('Alpha'); await expect(items(page).last()).toContainText('Gamma');
  // Renommer : le nom d'une autre affiche est refusé
  let li = await menu(page, 'Alpha', 'Renommer');
  await li.getByRole('textbox', {name: /^Nouveau nom/}).fill('beta'); await li.getByRole('button', {name: 'Renommer', exact: true}).click();
  await expect(li.getByRole('textbox')).toBeVisible();
  await li.getByRole('textbox', {name: /^Nouveau nom/}).fill('Premier'); await li.getByRole('button', {name: 'Renommer', exact: true}).click();
  await expect(page.locator('#saves-list li b', {hasText: /^Premier$/})).toBeVisible();
  // Dupliquer : « X (copie) », l'affiche ouverte ne change pas
  await menu(page, 'Premier', 'Dupliquer');
  await expect(page.locator('#saves-list li b', {hasText: /^Premier \(copie\)$/})).toBeVisible();
  await expect(items(page)).toHaveCount(5);
  await expect(page.locator('#open-state')).toContainText('Delta');
  // Corbeille : hors de la liste, remise sous un nom libre, puis vidée
  await menu(page, 'Premier \\(copie\\)', 'Mettre à la corbeille');
  await expect(items(page)).toHaveCount(4);
  await menu(page, 'Gamma', 'Mettre à la corbeille');
  await expect(page.locator('#trash > summary')).toContainText('2 affiches');
  await page.locator('#trash > summary').click();
  await page.getByRole('button', {name: 'Remettre « Gamma » dans Mes affiches'}).click();
  await expect(items(page)).toHaveCount(4);
  const empty = page.locator('#btn-trash-empty');
  await empty.click(); await expect(empty).toContainText('Confirmer'); await expect(page.locator('#trash')).toHaveCount(1);
  await empty.click(); await expect(page.locator('#trash')).toHaveCount(0);
  await expect(items(page)).toHaveCount(4);
  // Supprimer l'affiche ouverte : elle reste à l'écran, sans nom
  await menu(page, 'Delta', 'Mettre à la corbeille');
  await expect(page.locator('#open-state')).toContainText('pas encore enregistrée');
  await expect(items(page)).toHaveCount(3);
  expect(pageErrors).toEqual([]);
});

test('Fichier d\'affiche : importé sur une affiche existante, on choisit Remplacer, Garder les deux ou Ignorer', async ({page, pageErrors}) => {
  await start(page);
  await saveFirst(page, 'Alpha');
  await setTitle(page, 'Lyon'); await page.getByRole('button', {name: 'Enregistrer', exact: true}).click();
  const file = await download(page, () => page.getByRole('button', {name: 'Exporter l\'affiche ouverte'}).click());
  expect(file.json.format).toBe('city-map-studio/configuration'); expect(file.json.version).toBe(4); expect(file.json.id).toBeTruthy(); expect(file.json.name).toBe('Alpha');
  await setTitle(page, 'Nice'); await page.getByRole('button', {name: 'Enregistrer', exact: true}).click();
  // Importer le fichier d'avant : même affiche (même identifiant), contenu différent, rien n'est écrasé sans choix
  await page.locator('#cfg-in').setInputFiles(file.path);
  const plan = page.locator('#import-plan');
  await expect(plan).toContainText('plus ancien');
  expect(await title(page)).toBe('Nice');
  await expect(items(page)).toHaveCount(1);
  await plan.getByLabel(/^Que faire de « Alpha »/).selectOption('both');
  await plan.getByRole('button', {name: /^Importer/}).click();
  await expect(items(page)).toHaveCount(2);
  await expect(page.locator('#saves-list li b', {hasText: /^Alpha \(2\)$/})).toBeVisible();
  expect(await title(page)).toBe('Nice');   // l'affiche ouverte n'a pas bougé
  // Remplacer : l'affiche ouverte reçoit le contenu du fichier (étape annulable)
  await page.locator('#cfg-in').setInputFiles(file.path);
  await plan.getByLabel(/^Que faire de « Alpha »/).selectOption('replace');
  await plan.getByRole('button', {name: /^Importer/}).click();
  await expect.poll(() => title(page)).toBe('Lyon');
  await expect(page.locator('#open-state')).toContainText('à jour');
  await expect(items(page)).toHaveCount(2);
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'}).click();
  await expect.poll(() => title(page)).toBe('Nice');
  // Identique : ignoré par défaut, rien à importer
  await page.getByRole('button', {name: 'Enregistrer', exact: true}).click();
  const same = await download(page, () => page.getByRole('button', {name: 'Exporter l\'affiche ouverte'}).click());
  await page.locator('#cfg-in').setInputFiles(same.path);
  await expect(plan).toContainText('identique');
  await expect(plan.getByRole('button', {name: 'Rien à importer'})).toBeDisabled();
  await plan.getByRole('button', {name: 'Annuler'}).click(); await expect(plan).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test('Fichier de plusieurs affiches : export d\'une sélection ou de tout, import avec un choix par affiche', async ({page, pageErrors}) => {
  await start(page);
  await saveFirst(page, 'Alpha'); await saveAs(page, 'Beta'); await saveAs(page, 'Gamma');
  await page.getByRole('button', {name: 'Choisir des affiches…'}).click();
  await expect(page.getByRole('button', {name: /^Exporter la sélection/})).toBeDisabled();
  await page.getByLabel('Choisir « Alpha » pour l\'export').check(); await page.getByLabel('Choisir « Gamma » pour l\'export').check();
  const part = await download(page, () => page.getByRole('button', {name: 'Exporter la sélection (2)'}).click());
  expect(part.json.saves.map((s: {name: string}) => s.name).sort()).toEqual(['Alpha', 'Gamma']);
  await page.getByRole('button', {name: 'Terminer le choix'}).click();
  // Supprimer Alpha, puis réimporter le fichier : Alpha revient (nouvelle), Gamma existe déjà à l'identique
  await menu(page, 'Alpha', 'Mettre à la corbeille');
  await page.locator('#cfg-in').setInputFiles(part.path);
  const plan = page.locator('#import-plan');
  await expect(plan).toContainText('2 affiches dont 1 déjà présente');
  await expect(plan.getByLabel(/^Que faire de « Alpha »/)).toHaveValue('add');
  await expect(plan.getByLabel(/^Que faire de « Gamma »/)).toHaveValue('skip');
  await plan.getByRole('button', {name: 'Importer (1)'}).click();
  await expect(items(page)).toHaveCount(3);
  expect(pageErrors).toEqual([]);
});

test('Corbeille : une affiche supprimée depuis plus de 30 jours disparaît au démarrage, les autres comptent leurs jours', async ({page, pageErrors}) => {
  await start(page);
  await saveFirst(page, 'Alpha'); await setTitle(page, 'Alpha 2'); await page.waitForTimeout(700);
  const day = 86400000;
  await page.evaluate(async d => {
    const doc = JSON.parse(JSON.stringify((window as any).__cms.doc));
    const db = await new Promise<IDBDatabase>((res, rej) => { const r = indexedDB.open('city-map-studio'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const put = (id: string, name: string, ago: number) => new Promise<void>(res => { const t = db.transaction('documents', 'readwrite'), now = new Date().toISOString();
      t.objectStore('documents').put({id, name, savedAt: now, updatedAt: now, deletedAt: new Date(Date.now() - ago * d).toISOString(), doc}, id); t.oncomplete = () => res(); });
    await put('vieille0001', 'Vieille', 31); await put('recente0001', 'Récente', 10); db.close();
  }, day);
  await page.reload(); await page.waitForFunction(() => (window as any).__cms?.doc);
  await tab(page, 'object');
  await expect(page.locator('#trash > summary')).toContainText('1 affiche');
  await page.locator('#trash > summary').click();
  await expect(page.locator('#trash')).toContainText('Récente'); await expect(page.locator('#trash')).toContainText('20 jours restants');
  await expect(page.locator('#trash')).not.toContainText('Vieille');
  await expect(items(page)).toHaveCount(1);   // la corbeille ne compte pas dans la liste
  expect(pageErrors).toEqual([]);
});

test('Chaque affiche de la liste indique si elle est à jour ou modifiée, pas seulement l\'affiche ouverte', async ({page, pageErrors}) => {
  await start(page);
  await saveFirst(page, 'Alpha'); await saveAs(page, 'Beta');
  const tags = (n: string) => page.locator('#saves-list li', {has: page.locator('b', {hasText: new RegExp(`^${n}$`)})});
  await expect(tags('Alpha')).toContainText('à jour'); await expect(tags('Beta')).toContainText('à jour');
  await setTitle(page, 'Modifiée');
  await expect(tags('Beta')).toContainText('modifiée');
  await expect(tags('Alpha')).toContainText('à jour');
  // On quitte Beta sans l'enregistrer : son brouillon reste, et l'indicateur le dit depuis la liste
  await page.getByRole('button', {name: 'Ouvrir « Alpha »'}).click();
  await expect(tags('Alpha')).toContainText('Ouverte'); await expect(tags('Alpha')).toContainText('à jour');
  await expect(tags('Beta')).toContainText('modifiée'); await expect(tags('Beta')).not.toContainText('Ouverte');
  // Beta rouverte : elle retrouve son brouillon, qu'on enregistre : à jour partout
  await page.getByRole('button', {name: 'Ouvrir « Beta »'}).click();
  await expect.poll(() => title(page)).toBe('Modifiée');
  await page.getByRole('button', {name: 'Enregistrer', exact: true}).click();
  await expect(tags('Beta')).toContainText('à jour'); await expect(tags('Alpha')).toContainText('à jour');
  expect(pageErrors).toEqual([]);
});
