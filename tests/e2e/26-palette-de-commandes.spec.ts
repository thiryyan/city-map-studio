// Parcours 26 (#166, D2, D8) : palette de commandes, téléphone d'abord (Appareil S2x), puis ordinateur.
// Loupe toujours visible, plein écran, champ au focus ; recherche ; bascule directe (une étape d'historique, la palette reste ouverte,
// toucher de nouveau annule) ; navigation vers un curseur ; réglage sans objet grisé avec sa raison ; récents ; retour Android ;
// Échap ; Ctrl + K et « / » ; audit axe-core palette ouverte.
import AxeBuilder from '@axe-core/playwright';
import type {Page} from '@playwright/test';
import {expect, openApp, state, test, useFileEngine} from './support.js';

const dlg = (page: Page) => page.getByRole('dialog', {name: 'Rechercher un réglage'});
const box = (page: Page) => page.getByRole('combobox', {name: 'Rechercher un réglage'});
const opt = (page: Page, name: string | RegExp) => page.getByRole('option', {name});
const open = async (page: Page) => { await page.getByRole('button', {name: 'Rechercher un réglage'}).click(); await expect(dlg(page)).toBeVisible(); await expect(box(page)).toBeFocused(); };

test('téléphone : loupe, plein écran, recherche, bascule directe et annulation, récents, retour Android', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await page.waitForTimeout(1700);                                                          // temps de calme après le chargement (recentrages de la carte, parcours 09)
  await page.evaluate(() => (window as any).__cms.setSheet('peek'));                       // panneau replié : la loupe reste visible
  await open(page);
  const b = await page.locator('.cmdk-box').boundingBox(), vp = page.viewportSize()!;
  expect(b!.width).toBe(vp.width); expect(b!.y).toBe(0);                                     // plein écran, champ en haut
  await expect(page.getByText('Tapez un mot')).toBeVisible();                               // aucun récent au premier usage
  await box(page).fill('dorure');
  await expect(opt(page, /^Dorure/)).toHaveAttribute('aria-selected', 'true');
  await expect(box(page)).toHaveAttribute('aria-activedescendant', 'cmdk-o0');
  await expect(page.locator('#cmdk-live')).toHaveText(/réglages? trouvés?/);
  await expect(opt(page, /^Dorure/)).toContainText('L’allure › Plus de réglages › Papier');
  const h0 = await page.evaluate(() => (window as any).__cms.hist.past.length);
  await opt(page, /^Dorure/).click();                                                       // bascule : la palette reste ouverte
  await expect.poll(() => state(page, 'st.style.effects.foil')).toBe(true);
  await expect(dlg(page)).toBeVisible(); await expect(opt(page, /^Dorure/)).toContainText('✓');
  await expect(page.locator('#cmdk-live')).toHaveText('Dorure : activé');
  await expect.poll(() => page.evaluate(() => (window as any).__cms.hist.past.length), {timeout: 5000}).toBe(h0 + 1);   // une étape d'historique
  await box(page).press('Enter');                                                           // toucher de nouveau (ou Entrée) annule
  await expect.poll(() => state(page, 'st.style.effects.foil')).toBe(false);
  await page.goBack();                                                                      // retour Android
  await expect(dlg(page)).toBeHidden();
  await open(page);
  await expect(page.getByRole('listbox', {name: 'Commandes récentes'}).getByRole('option', {name: /^Dorure/})).toBeVisible();   // récent en tête
  await page.getByRole('button', {name: 'Fermer la recherche'}).click();
  await expect(dlg(page)).toBeHidden();
  expect(pageErrors).toEqual([]);
});

test('navigation vers un curseur, réglage sans objet grisé, commande qui ferme la palette', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await open(page);
  await box(page).fill('taille du titre'); await box(page).press('Enter');
  await expect(dlg(page)).toBeHidden();
  await expect(page.locator('#tab-story')).toHaveClass(/\bon\b/);
  await expect(page.locator('input[data-k="style.typography.textScale.title"]')).toBeFocused();
  await page.evaluate(() => (window as any).__cms.setKind('illustration'));
  await open(page);
  await box(page).fill('eau hachuree');                                                     // sans accent
  const o = opt(page, /^Eau hachurée/);
  await expect(o).toHaveAttribute('aria-disabled', 'true'); await expect(o).toContainText('Sans objet sur une affiche illustrée');
  await box(page).press('Enter');
  expect(await state(page, 'st.style.effects.hatch')).toBe(false);
  await expect(page.locator('#cmdk-live')).toHaveText(/Sans objet/);
  await box(page).fill('mur'); await box(page).press('ArrowDown'); await box(page).press('Home');
  await expect(box(page)).toHaveAttribute('aria-activedescendant', 'cmdk-o0');
  await box(page).fill('voir l affiche au mur'); await box(page).press('Enter');
  await expect(dlg(page)).toBeHidden();
  await expect(page.getByRole('dialog', {name: 'Aperçu au mur'})).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('ordinateur : Ctrl + K, « / » hors d’un champ, Échap rend le focus', async ({browser}) => {
  const ctx = await browser.newContext({viewport: {width: 1280, height: 800}}), page = await ctx.newPage();
  await openApp(page, {consent: true, welcomed: true});
  await page.locator('body').press('Control+k'); await expect(dlg(page)).toBeVisible(); await expect(box(page)).toBeFocused();
  const b = await page.locator('.cmdk-box').boundingBox(); expect(b!.width).toBeLessThanOrEqual(560);
  await box(page).press('Escape'); await expect(dlg(page)).toBeHidden();
  await page.locator('body').press('/'); await expect(dlg(page)).toBeVisible();
  await box(page).press('Escape');
  await page.getByRole('button', {name: 'Rechercher un réglage'}).click(); await box(page).press('Escape');
  await expect(page.getByRole('button', {name: 'Rechercher un réglage'})).toBeFocused();   // retour à l'élément d'origine
  await page.evaluate(() => document.querySelectorAll<HTMLDetailsElement>('#tab-story details').forEach(d => { d.open = true; }));
  await page.locator('input[data-k="texts.title"]').focus(); await page.keyboard.press('/');   // « / » dans un champ : simple caractère
  await expect(dlg(page)).toBeHidden();
  await ctx.close();
});

test('axe-core : palette ouverte, résultats et récents', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await open(page); await box(page).fill('bati');
  await expect(page.getByRole('option').first()).toBeVisible();
  const r = await new AxeBuilder({page}).include('#cmdk').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
  expect(r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => `${v.id} : ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([]);
  const sizes = await page.locator('#cmdk-list [role=option]').evaluateAll(els => els.map(e => e.getBoundingClientRect().height));
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(48);                                     // cibles tactiles de 48 px au moins
  expect(pageErrors).toEqual([]);
});
