// Parcours 34 (#182, chantiers A et B) : la section « Inspirez-moi » réunit Variantes, Mes recettes et Décrire en mots en trois onglets ;
// « Plus de réglages » de L'allure est structuré en groupes nommés, chacun replié séparément, l'ensemble gardant sa mémoire `cms:more:look`.
import {expect, more, openApp, tab, test, useFileEngine} from './support.js';

test('Inspirez-moi : trois onglets, un seul panneau monté, flèches, onglet gardé', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await tab(page, 'look');
  // Une seule section en tête de l'étape (plus de Variantes, Recettes et Décrire en mots séparés)
  await expect(page.locator('#fold-inspire')).toHaveJSProperty('open', true);
  for (const id of ['fold-variants', 'fold-describe', 'fold-recipes']) await expect(page.locator(`#${id}`)).toHaveCount(0);
  const tabs = page.locator('#inspire-tabs').getByRole('tab');
  await expect(tabs).toHaveText(['Variantes', 'Mes recettes', 'Décrire en mots']);
  await expect(page.locator('#insp-tb-variants')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#variants-grid')).toBeVisible();
  await expect(page.locator('#describe-request')).toHaveCount(0);
  // Tab sort de la rangée d'onglets (un seul arrêt) ; flèches, Début, Fin
  await expect(page.locator('#inspire-tabs [role=tab][tabindex="0"]')).toHaveCount(1);
  await page.locator('#insp-tb-variants').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#insp-tb-recipes')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#insp-tb-recipes')).toBeFocused();
  await expect(page.locator('#recipe-name')).toBeVisible();
  await expect(page.locator('#variants-grid')).toHaveCount(0);                 // le panneau quitté n'est plus monté : la grille ne calcule plus
  await expect(page.locator('#inspire-panel')).toHaveAttribute('aria-labelledby', 'insp-tb-recipes');
  await page.keyboard.press('End');
  await expect(page.locator('#insp-tb-describe')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#describe-request')).toBeVisible();
  await page.keyboard.press('ArrowRight');                                      // retour au premier
  await expect(page.locator('#insp-tb-variants')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Home'); await page.keyboard.press('ArrowLeft');    // le premier, puis le dernier
  await expect(page.locator('#insp-tb-describe')).toHaveAttribute('aria-selected', 'true');
  // L'onglet est mémorisé par appareil
  await page.reload(); await page.waitForFunction(() => !!(window as any).__cms?.doc && document.getElementById('poster'), null, {timeout: 20000});
  await tab(page, 'look');
  await expect(page.locator('#insp-tb-describe')).toHaveAttribute('aria-selected', 'true');
  // Replier la section masque les trois panneaux
  await page.locator('#fold-inspire > summary').click();
  await expect(page.locator('#inspire-tabs')).toBeHidden();
  expect(pageErrors).toEqual([]);
});

test('Plus de réglages : groupes nommés repliés séparément, mémoire de l\'ensemble conservée', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await tab(page, 'look', {folded: true});
  await more(page, 'look');
  const groups = page.locator('#more-look > #look-more-root > details > summary > span, #more-look > #look-more-root > div > details > summary > span');
  await expect(groups).toHaveText(['Couleurs', 'Papier', 'Effets', 'Textes']);
  // Chaque groupe est replié d'office, et se déplie seul
  for (const id of ['colors', 'paper', 'fx', 'texts']) await expect(page.locator(`#fold-more-${id}`)).toHaveJSProperty('open', false);
  await page.locator('#fold-more-fx > summary').click();
  await expect(page.locator('#fold-more-fx')).toHaveJSProperty('open', true);
  // « Calques » est un groupe du premier niveau de l'allure, hors de « Plus de réglages »
  await expect(page.locator('#more-look #fold-look-layers')).toHaveCount(0);
  await expect(page.locator('#fold-look-layers')).toHaveJSProperty('open', false);
  await expect(page.locator('input[data-k="style.effects.hatch"]')).toBeVisible();
  await expect(page.locator('input[data-k="style.layers.parks"]')).toBeHidden();
  await page.locator('#fold-look-layers > summary').click();
  await expect(page.locator('input[data-k="style.layers.parks"]')).toBeVisible();
  await expect(page.locator('#fold-more-papier')).toHaveCount(0);
  // L'ensemble garde sa mémoire `cms:more:look` ; chaque groupe la sienne
  await expect.poll(() => page.evaluate(() => [localStorage.getItem('cms:more:look'), localStorage.getItem('cms:fold:fold-more-fx'), localStorage.getItem('cms:fold:fold-look-layers'), localStorage.getItem('cms:fold:fold-more-paper')])).toEqual(['1', '1', '1', null]);
  await page.reload(); await page.waitForFunction(() => !!(window as any).__cms?.doc && document.getElementById('poster'), null, {timeout: 20000});
  await tab(page, 'look', {folded: true});
  await expect(page.locator('#more-look')).toHaveJSProperty('open', true);
  await expect(page.locator('#fold-more-fx')).toHaveJSProperty('open', true);
  await expect(page.locator('#fold-more-paper')).toHaveJSProperty('open', false);
  // Une affiche illustrée n'a ni effets ni calques de carte
  await page.evaluate(() => (window as any).__cms.setKind('illustration'));
  await expect(page.locator('#fold-more-fx')).toBeHidden(); await expect(page.locator('#fold-look-layers')).toBeHidden();
  await expect(page.locator('#fold-more-texts')).toBeVisible();
  expect(pageErrors).toEqual([]);
});
