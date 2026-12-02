// Parcours 22 (#151) : Histoires. Une histoire pose les textes et l'ambiance d'une occasion en UNE étape d'historique annulable ; ce qui a été
// saisi n'est jamais écrasé en silence ; « Vos textes » (L'histoire) et « Réglages de l'allure » (L'allure) sont repliés par défaut.
import {expect, openApp, state, tab, test, useFileEngine} from './support.js';

const doc = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const d = (window as any).__cms.doc;
  return {ded: d.texts.dedication, names: d.texts.names, date: d.texts.date, title: d.texts.title, theme: d.style.theme, layout: d.style.layout, marker: d.style.markerStyle, kind: d.kind,
    show: {...d.style.typography.show}};
});

test('L\'histoire : groupes Histoires, textes et allure repliés par défaut', async ({page}) => {
  await openApp(page, {consent: true, welcomed: true});
  await tab(page, 'story', {folded: true});
  // « Histoires » : groupe replié par défaut, comme les autres ; les neuf cartes reviennent à l'ouverture
  await expect(page.locator('#fold-stories')).toHaveJSProperty('open', false);
  await expect(page.locator('#stories')).toBeHidden();
  await page.locator('#fold-stories > summary').click();
  await expect(page.locator('#stories button')).toHaveCount(9);
  await expect(page.locator('#stories button').first()).toContainText('Une rencontre');
  // « Vos textes » : replié par défaut, comme les autres groupes ; les champs reviennent à l'ouverture
  await expect(page.locator('#fold-texts')).toHaveJSProperty('open', false);
  await expect(page.locator('input[data-k="texts.title"]')).toBeHidden();
  await page.locator('#fold-texts > summary').click();
  await expect(page.locator('input[data-k="texts.title"]')).toBeVisible();
  // « Réglages de l'allure » : replié par défaut ; Variantes reste ouverte
  await tab(page, 'look', {folded: true});
  await expect(page.locator('#fold-look-core')).toHaveJSProperty('open', false);
  await expect(page.locator('#ambiances')).toBeHidden();
  await page.locator('#fold-look-core > summary').click();
  await expect(page.locator('#ambiances')).toBeVisible();
});

test('Une histoire : textes et ambiance en une seule étape annulable ; date et noms saisis conservés', async ({page}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await tab(page, 'story');
  const before = await doc(page);
  await page.locator('#stories [data-v="naissance"]').click();
  const a = await doc(page);
  expect(a.ded).toBe('Bienvenue, petit trésor');
  expect(a.names).toBe('Léa');   // noms d'exemple : remplacés
  expect(a.date).toBe(before.date);   // la date n'est jamais inventée
  expect([a.theme, a.layout, a.marker]).toEqual(['sage', 'arch', 'feet']);   // ambiance « Naissance sauge »
  expect(a.show.dedication).toBe(true);
  await expect(page.locator('.toast, #toast').first()).toContainText('Une naissance');
  // Une seule annulation suffit pour tout rétablir
  await page.getByRole('button', {name: /Annuler/}).first().click();
  expect(await doc(page)).toEqual(before);
  // Rétablir rejoue l'histoire entière
  await page.getByRole('button', {name: /Rétablir/}).first().click();
  expect((await doc(page)).theme).toBe('sage');

  // Des noms saisis ne sont jamais remplacés ; la dédicace, si
  await page.locator('input[data-k="texts.names"]').fill('Léa & Tom');
  await page.locator('#stories [data-v="mariage"]').click();
  const b = await doc(page);
  expect(b.names).toBe('Léa & Tom'); expect(b.ded).toBe('Le plus beau jour de notre vie');
  expect(b.theme).toBe('gallery');
  // Un noms d'exemple d'une autre histoire est remplacé
  await page.locator('input[data-k="texts.names"]').fill('Famille Martin');
  await page.locator('#stories [data-v="reussite"]').click();
  expect((await doc(page)).names).toBe('Camille');
});

test('Une histoire : le type d\'affiche n\'est jamais changé en silence, le message conseille', async ({page}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await tab(page, 'story');
  await page.locator('#stories [data-v="hommage"]').click();
  expect((await doc(page)).kind).toBe('map');   // inchangé
  await expect(page.locator('.toast, #toast').first()).toContainText('Carte + illustration');
  expect(await state(page, 'st.style.theme')).toBe('ink');   // l'ambiance de l'histoire est bien posée
});

test('Express : l\'histoire est le premier geste, ignorable', async ({page}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await page.getByRole('button', {name: 'Créer en cinq gestes'}).click();
  const dlg = page.locator('#express');
  await expect(dlg.getByText('Geste 1 sur 5')).toBeVisible();
  await expect(dlg.locator('#ex-stories button')).toHaveCount(9);
  const before = await doc(page);
  await dlg.getByRole('button', {name: 'Passer'}).click();   // ignorée : rien ne change
  await expect(dlg.getByText('Geste 2 sur 5')).toBeVisible();
  expect(await doc(page)).toEqual(before);
});
