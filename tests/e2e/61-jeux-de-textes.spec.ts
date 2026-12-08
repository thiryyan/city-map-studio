// Parcours 61 (#199) : « Mes textes seuls » (histoire vide) et jeux de textes (enregistrer, restaurer, fichier .txt).
import {readFileSync} from 'node:fs';
import {expect, fold, openApp, settled, state, tab, test, useFileEngine} from './support.js';

test('histoire « Mes textes seuls » : mes textes restent, les exemples partent, réglages par défaut, toutes les lignes affichées', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'story'); await fold(page, 'fold-texts');
  await page.locator('[data-k="texts.dedication"]').fill('Pour Camille, 2024');
  const theme = await state(page, 'st.style.theme');
  await fold(page, 'fold-stories');
  await page.locator('#story-own').click();
  await settled(page);
  expect(await state(page, 'st.texts.dedication')).toBe('Pour Camille, 2024');
  expect(await state(page, 'st.style.typography.show.dedication')).toBe(true);
  for (const k of ['title', 'subtitle', 'names', 'date']) { expect(await state(page, `st.texts.${k}`), k).toBe(''); expect(await state(page, `st.style.typography.show.${k}`), k).toBe(true); }
  expect(await state(page, 'st.style.theme')).toBe(theme);   // thème par défaut, comme avant
  expect(pageErrors).toEqual([]);
});

test('jeux de textes : enregistrer, restaurer sur une autre affiche, exporter et réimporter un fichier .txt', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'story'); await fold(page, 'fold-texts'); await fold(page, 'fold-textsets');
  await page.locator('[data-k="texts.title"]').fill('Tours');
  await page.locator('[data-k="texts.names"]').fill('Léa & Tom');
  await page.locator('#textset-name').fill('Mariage');
  await page.locator('#textset-save').click();
  await expect(page.locator('#textset-list li')).toHaveCount(1);
  await expect(page.locator('#textset-list li').first()).toContainText('Mariage');
  // Autre affiche : les textes changent, restaurer ne remet que les textes (le thème reste)
  await page.locator('[data-k="texts.title"]').fill('Autre');
  await page.locator('[data-k="texts.names"]').fill('');
  const theme = await state(page, 'st.style.theme');
  await page.locator('#textset-list [data-act=restore]').click();
  await settled(page);
  expect(await state(page, 'st.texts.title')).toBe('Tours'); expect(await state(page, 'st.texts.names')).toBe('Léa & Tom');
  expect(await state(page, 'st.style.theme')).toBe(theme);
  // Fichier .txt : export, modification hors de l'application, import
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#textset-export').click()]);
  const txt = readFileSync((await dl.path())!, 'utf8');
  expect(txt).toContain('Titre : Tours'); expect(txt).toContain('Noms : Léa & Tom');
  await page.locator('#textset-file').setInputFiles({name: 'textes.txt', mimeType: 'text/plain', buffer: Buffer.from(txt.replace('Titre : Tours', 'Titre : Angers').replace('Le 23 septembre 2023', 'Le 5 juin 2025'), 'utf8')});
  await expect.poll(() => state(page, 'st.texts.title')).toBe('Angers');
  expect(await state(page, 'st.texts.date')).toBe('Le 5 juin 2025');
  expect(await state(page, 'st.texts.names')).toBe('Léa & Tom');
  // Suppression
  await page.locator('#textset-list [data-act=delete]').click();
  await expect(page.locator('#textset-list li')).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
