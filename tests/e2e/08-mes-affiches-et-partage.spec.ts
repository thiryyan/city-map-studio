// Parcours 8 : Mes affiches (enregistrer, restaurer, supprimer, sauvegarde complète) et lien partagé.
import {readFileSync} from 'node:fs';
import {expect, more, openApp, tab, test, useFileEngine} from './support.js';

test('Mes affiches : enregistrer, restaurer, supprimer, sauvegarder ; lien partagé', async ({page, context, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const st = <T,>(expr: string) => page.evaluate(`(()=>{const st=__cms.doc; return ${expr}})()`) as Promise<T>;
  await tab(page, 'object'); await more(page, 'object');

  // Liste vide : message, sauvegarde complète désactivée ; nom proposé : titre et noms
  await expect(page.locator('#savesEmpty')).toBeVisible();
  await expect(page.locator('#bSavesBackup')).toBeDisabled();
  await expect(page.locator('#saveName')).toHaveValue('Blois · Alice & Mathias');

  // Enregistrer une affiche (elle devient une affiche nommée, toujours ouverte), puis une copie sous un autre nom : la copie devient
  // l'affiche en cours. Chaque affiche a son enregistrement : modifier la copie ne touche pas la première. Un nom déjà pris (casse ignorée) : mise à jour.
  await page.locator('#saveName').fill('Carte ancienne'); await page.locator('#saveForm button[type=submit]').click();
  await expect(page.locator('#savesList .save')).toHaveCount(1);
  expect(await page.evaluate(() => (document.querySelector('#savesList img') as HTMLImageElement).src.startsWith('data:image/jpeg'))).toBe(true);
  await page.locator('#saveName').fill('Nuit à Lyon'); await page.locator('#saveName').press('Enter');
  await expect(page.locator('#savesList .save')).toHaveCount(2);
  await page.waitForTimeout(2600);   // l'état chargé est le point de départ de l'historique : calme de 2,5 s après le démarrage
  await tab(page, 'story'); await page.locator('input[data-k="texts.title"]').fill('Lyon');
  expect(await st('st.texts.title')).toBe('Lyon');
  await page.waitForTimeout(700);   // enregistrement différé de l'affiche en cours (« Nuit à Lyon »)
  await tab(page, 'object'); await more(page, 'object');
  await page.locator('#saveName').fill('nuit à lyon'); await page.locator('#saveForm button[type=submit]').click();
  await expect(page.locator('#savesList .save')).toHaveCount(2);

  // Restaurer la première : elle devient l'affiche en cours, avec son titre d'origine (Blois)
  await page.locator('#savesList button[aria-label="Restaurer « Carte ancienne »"]').click();
  await expect.poll(() => st('st.texts.title')).toBe('Blois');
  await expect(page.locator('#savesList')).toBeVisible();
  // Historique propre à chaque affiche : rien à annuler sur « Carte ancienne » ; sur « Nuit à Lyon », Annuler ramène le titre à Blois
  await expect(page.locator('#bUndo')).toBeDisabled();
  await page.locator('#savesList button[aria-label="Restaurer « nuit à lyon »"]').click();
  await expect.poll(() => st('st.texts.title')).toBe('Lyon');
  await expect(page.locator('#bUndo')).toBeEnabled();
  await page.locator('#bUndo').click();
  await expect.poll(() => st('st.texts.title')).toBe('Blois');
  await page.locator('#savesList button[aria-label="Restaurer « Carte ancienne »"]').click();
  await expect.poll(() => st('st.texts.title')).toBe('Blois');

  // Sauvegarde complète : un fichier JSON qui contient les deux affiches
  const [backup] = await Promise.all([page.waitForEvent('download'), page.locator('#bSavesBackup').click()]);
  const json = JSON.parse(readFileSync((await backup.path())!, 'utf8'));
  expect(JSON.stringify(json)).toContain('Carte ancienne'); expect(JSON.stringify(json)).toContain('nuit à lyon');   // mise à jour sous le nom saisi en dernier

  // Persistance : les affiches survivent à un rechargement
  await page.waitForTimeout(500);
  await page.reload(); await page.waitForFunction(() => (window as any).__cms?.doc);
  await tab(page, 'object'); await more(page, 'object');
  await expect(page.locator('#savesList .save')).toHaveCount(2);

  // Supprimer : en deux temps (le premier toucher demande confirmation)
  const del = page.locator('#savesList button[aria-label="Supprimer « Carte ancienne »"]');
  await del.click(); await expect(del).toHaveText('Supprimer ?'); await expect(page.locator('#savesList .save')).toHaveCount(2);
  await del.click();
  await expect(page.locator('#savesList .save')).toHaveCount(1);

  // Lien partagé : l'affiche est encodée dans l'adresse ; une autre session l'ouvre telle quelle, sans proposition d'ambiance
  await tab(page, 'story'); await page.locator('input[data-k="texts.title"]').fill('Chambord');
  const url = await page.evaluate(async () => (await (window as any).__cms.encodeShare()).url as string);
  expect(url).toContain('#');
  const other = await context.newPage();
  await other.addInitScript(() => { try { localStorage.setItem('cms:consent', '1'); } catch { /* indisponible */ } });
  await other.route('**/*', r => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort());
  await other.goto(url); await other.reload();
  await other.waitForFunction(() => (window as any).__cms?.doc?.texts?.title === 'Chambord', null, {timeout: 20000});
  await expect(other.locator('#welStrip')).toBeHidden();
  expect(pageErrors).toEqual([]);
});

test('L\'objet : tout l\'essentiel est visible sans « Plus de réglages »', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await tab(page, 'object');
  for (const name of ['A4', 'A3', '50 × 70 cm', '10 × 15 cm', 'Portrait', 'Paysage', 'Image PNG', 'Document PDF', 'Voir l\'affiche au mur', 'Enregistrer'])
    await expect(page.getByRole('button', {name, exact: true}), name).toBeVisible();
  // zone de sécurité et fichier de configuration : sous « Plus de réglages »
  for (const l of [page.getByLabel(/Afficher la zone de sécurité/), page.getByRole('button', {name: 'Télécharger l\'affiche en cours'})]) await expect(l).toBeHidden();
  await more(page, 'object');
  await expect(page.getByLabel(/Afficher la zone de sécurité/)).toBeVisible();
  await expect(page.getByRole('button', {name: 'Télécharger l\'affiche en cours'})).toBeVisible();
  await expect(page.getByLabel('Ouvrir un fichier')).toBeAttached();
  await expect(page.locator('#bExport')).toBeVisible();
  await expect(page.locator('#changesList')).toBeAttached();   // relecture
  expect(pageErrors).toEqual([]);
});

test('relecture : réglage modifié listé, réinitialisé par partie ; « Tout réinitialiser » demande confirmation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await tab(page, 'look'); await more(page, 'look');
  await page.getByLabel('Eau hachurée').check();
  await tab(page, 'object');
  const item = page.locator('#changesList li', {hasText: 'Effets de tracé'});
  await expect(item).toContainText('Eau hachurée');
  await item.getByRole('button', {name: 'Réinitialiser : Effets de tracé'}).click();
  await expect(item).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).__cms.doc.style.effects.hatch)).toBe(false);
  await expect(page.locator('#changesEmpty')).toBeVisible();
  await page.locator('#bReset').click();
  await expect(page.locator('#bReset')).toHaveText('Confirmer ?');
  await page.locator('#bReset').click();
  await expect(page.locator('#bReset')).toHaveText('Tout réinitialiser');
  expect(pageErrors).toEqual([]);
});

test('Mes affiches : remplacer une autre affiche demande confirmation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await tab(page, 'object');
  const save = async (n: string) => { await page.locator('#saveName').fill(n); await page.locator('#saveForm button[type=submit]').click(); };
  await save('Un'); await save('Deux');   // « Deux » est une copie, désormais en cours
  await expect(page.locator('#savesList .save')).toHaveCount(2);
  await save('un');   // le nom d'une AUTRE affiche : rien n'est remplacé sans accord
  await expect(page.locator('#replaceAsk')).toBeVisible();
  await expect(page.locator('#savesList .save')).toHaveCount(2);
  await page.locator('#bReplaceNo').click(); await expect(page.locator('#replaceAsk')).toHaveCount(0);
  await expect(page.locator('#savesList .save')).toHaveCount(2);
  await save('un'); await page.locator('#bReplaceYes').click();
  await expect(page.locator('#replaceAsk')).toHaveCount(0);
  await expect(page.locator('#savesList .save')).toHaveCount(2);   // « Deux » a pris la place de « Un » : toujours deux affiches, et le nom saisi est repris
  expect(pageErrors).toEqual([]);
});
