// Parcours 8 : Mes affiches (enregistrer, restaurer, supprimer, sauvegarde complète) et lien partagé.
import {readFileSync} from 'node:fs';
import {expect, openApp, tab, test, useFileEngine} from './support.js';

test('Mes affiches : enregistrer, restaurer, supprimer, sauvegarder ; lien partagé', async ({page, context, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const st = <T,>(expr: string) => page.evaluate(`(()=>{const st=__cms.st; return ${expr}})()`) as Promise<T>;
  await tab(page, 'export');

  // Liste vide : message, sauvegarde complète désactivée ; nom proposé : titre et noms
  await expect(page.locator('#savesEmpty')).toBeVisible();
  await expect(page.locator('#bSavesBackup')).toBeDisabled();
  await expect(page.locator('#saveName')).toHaveValue('Blois · Alice & Mathias');

  // Enregistrer deux affiches, puis une troisième sous un nom déjà pris (casse ignorée) : mise à jour, pas de doublon
  await page.locator('#saveName').fill('Carte ancienne'); await page.locator('#saveForm button[type=submit]').click();
  await expect(page.locator('#savesList .save')).toHaveCount(1);
  expect(await page.evaluate(() => (document.querySelector('#savesList img') as HTMLImageElement).src.startsWith('data:image/jpeg'))).toBe(true);
  await page.evaluate(() => { (window as any).__cms.st.texts.title; });
  await tab(page, 'textes'); await page.locator('input[data-k="texts.title"]').fill('Lyon');
  await tab(page, 'export');
  await page.locator('#saveName').fill('Nuit à Lyon'); await page.locator('#saveName').press('Enter');
  await expect(page.locator('#savesList .save')).toHaveCount(2);
  await page.locator('#saveName').fill('nuit à lyon'); await page.locator('#saveForm button[type=submit]').click();
  await expect(page.locator('#savesList .save')).toHaveCount(2);

  // Restaurer la première : le titre revient à Blois
  expect(await st('st.texts.title')).toBe('Lyon');
  await page.locator('#savesList button[aria-label="Restaurer « Carte ancienne »"]').click();
  await expect.poll(() => st('st.texts.title')).toBe('Blois');
  await expect(page.locator('#savesList')).toBeVisible();

  // Sauvegarde complète : un fichier JSON qui contient les deux affiches
  const [backup] = await Promise.all([page.waitForEvent('download'), page.locator('#bSavesBackup').click()]);
  const json = JSON.parse(readFileSync((await backup.path())!, 'utf8'));
  expect(JSON.stringify(json)).toContain('Carte ancienne'); expect(JSON.stringify(json)).toContain('nuit à lyon');   // mise à jour sous le nom saisi en dernier

  // Persistance : les affiches survivent à un rechargement
  await page.waitForTimeout(500);
  await page.reload(); await page.waitForFunction(() => (window as any).__cms?.st);
  await tab(page, 'export');
  await expect(page.locator('#savesList .save')).toHaveCount(2);

  // Supprimer : en deux temps (le premier toucher demande confirmation)
  const del = page.locator('#savesList button[aria-label="Supprimer « Carte ancienne »"]');
  await del.click(); await expect(del).toHaveText('Supprimer ?'); await expect(page.locator('#savesList .save')).toHaveCount(2);
  await del.click();
  await expect(page.locator('#savesList .save')).toHaveCount(1);

  // Lien partagé : l'affiche est encodée dans l'adresse ; une autre session l'ouvre telle quelle, sans proposition d'ambiance
  await tab(page, 'textes'); await page.locator('input[data-k="texts.title"]').fill('Chambord');
  const url = await page.evaluate(async () => (await (window as any).__cms.encodeShare()).url as string);
  expect(url).toContain('#');
  const other = await context.newPage();
  await other.addInitScript(() => { try { localStorage.setItem('cms:consent', '1'); } catch { /* indisponible */ } });
  await other.route('**/*', r => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort());
  await other.goto(url); await other.reload();
  await other.waitForFunction(() => (window as any).__cms?.st?.texts?.title === 'Chambord', null, {timeout: 20000});
  await expect(other.locator('#welStrip')).toBeHidden();
  expect(pageErrors).toEqual([]);
});
