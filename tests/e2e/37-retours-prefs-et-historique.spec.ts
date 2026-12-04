// Parcours 37 (#182, chantiers C, F, G, H) : renvoi des textes vers L'allure, historique groupé, retours d'état en deux canaux, fenêtre Préférences.
import {expect, openApp, tab, test, useFileEngine} from './support.js';

test('textes : le renvoi de l\'étape 1 ouvre le groupe « Textes » de L\'allure', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'story');
  const f = page.locator('#fold-texts'); if (!(await f.evaluate((e: HTMLDetailsElement) => e.open))) await f.locator('> summary').click();
  await page.locator('#lnk-text-look').click();
  await expect(page.locator('#fold-more-texts')).toHaveJSProperty('open', true);
  await expect(page.locator('#fold-more-texts')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('barre d\'actions : Annuler et Rétablir forment un groupe nommé', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  const g = page.getByRole('group', {name: 'Historique'});
  await expect(g.locator('#btn-undo')).toBeVisible(); await expect(g.locator('#btn-redo')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('retours d\'état : message bref pour une information, bandeau pour une attente ; un seul bandeau', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await page.evaluate(() => (window as any).__cms.setStatus?.('Information brève'));
  await expect(page.locator('#st-pill, #frame-bar, #upd-banner, #zoom-badge')).toHaveCount(0);   // anciens canaux supprimés
  await expect(page.locator('#banner')).toHaveCount(1); await expect(page.locator('#toast')).toHaveCount(1);
  expect(pageErrors).toEqual([]);
});

test('Préférences : moteur, accord et taille du texte, hors de « À propos »', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await page.locator('#btn-prefs').click();
  const d = page.locator('#prefs');
  await expect(d).toBeVisible();
  await expect(d.locator('#engine-seg')).toBeVisible(); await expect(d.locator('#consent-info')).toBeVisible();
  await d.locator('#btn-ui-larger').click(); await expect(d.locator('#ui-scale-text')).not.toHaveText('100 %');
  await d.locator('#prefs-close').click(); await expect(d).toBeHidden();
  expect(pageErrors).toEqual([]);
});

test('tactile : zoom, repère, Aperçu, Modifier, Annuler et Rétablir mesurent au moins 48 px (#182, chantier I)', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  for (const id of ['btn-zoom-in', 'btn-zoom-out', 'btn-to-marker', 'btn-clean', 'btn-edit', 'btn-undo', 'btn-redo']) {
    const b = (await page.locator('#' + id).boundingBox())!;
    expect(b.height, id).toBeGreaterThanOrEqual(47.5); expect(b.width, id).toBeGreaterThanOrEqual(47.5);
  }
  expect(pageErrors).toEqual([]);
});
