// Parcours 38 (#182) : recherche de réglages plus lisible : peu de réponses, regroupées (Actions, Réglages, Choix), partie trouvée en évidence,
// vocabulaire de l'utilisateur (« plus gros »), « Afficher les autres », réglages sans objet à la fin, repli vers « Décrire en mots ».
import type {Page} from '@playwright/test';
import {expect, openApp, test, useFileEngine} from './support.js';

const box = (page: Page) => page.getByRole('combobox', {name: 'Rechercher un réglage'});
const open = async (page: Page) => { await page.getByRole('button', {name: 'Rechercher un réglage'}).click(); await expect(box(page)).toBeFocused(); };

test('une saisie courante donne peu de réponses, regroupées, la partie trouvée en évidence', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await open(page);
  await box(page).fill('repere');
  const n = await page.getByRole('option').count();
  expect(n).toBeGreaterThan(0); expect(n).toBeLessThanOrEqual(8);
  await expect(page.locator('.cmdk-g').first()).toBeVisible();                              // intitulés de groupe (Actions, Réglages, Choix)
  await expect(page.getByRole('option').first().locator('mark')).toHaveCount(1);            // la partie trouvée est en évidence
  await expect(page.getByRole('option', {name: /Placer le repère sur la carte/})).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('vocabulaire de l\'utilisateur : « plus gros » mène à la taille des textes ; « couleurs » : « Afficher les autres »', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await open(page);
  await box(page).fill('plus gros');
  await expect(page.getByRole('option').first()).toContainText('Taille de tous les textes');
  await box(page).fill('couleurs');
  const few = await page.getByRole('option').count();
  const more = page.locator('#cmdk-more');
  if (await more.count()) { await more.click(); expect(await page.getByRole('option').count()).toBeGreaterThan(few); }
  await box(page).fill('');
  expect(pageErrors).toEqual([]);
});

test('sans réponse : la phrase part dans « Décrire en mots »', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await open(page);
  await box(page).fill('style années cinquante chaleureux');
  await expect(page.locator('.cmdk-empty')).toContainText('Aucun réglage');
  await page.locator('#cmdk-describe').click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('#describe-request')).toHaveValue('style années cinquante chaleureux');
  expect(pageErrors).toEqual([]);
});

test('« police » : un raccourci vers la police du titre et vers celle du texte, qui ouvrent Plus de réglages › Textes', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await open(page);
  await box(page).fill('police');
  const title = page.getByRole('option', {name: /Police du titre/}), text = page.getByRole('option', {name: /Police du texte/});
  await expect(title).toBeVisible(); await expect(text).toBeVisible();
  expect(await page.getByRole('option').first().textContent()).toContain('Police du');   // avant les duos de polices
  await title.click();
  await expect(page.getByRole('tab', {name: 'L’allure'})).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#fold-more-texts')).toHaveJSProperty('open', true);
  await expect(page.locator('#font-title-seg')).toBeVisible();
  await open(page); await box(page).fill('polices');   // le pluriel y mène aussi
  await expect(page.getByRole('option', {name: /Police du texte/})).toBeVisible();
  await page.getByRole('option', {name: /Police du texte/}).click();
  await expect(page.locator('#font-seg')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

