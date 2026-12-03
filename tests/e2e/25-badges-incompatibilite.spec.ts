// Parcours 25 (#166, D9) : badges d'incompatibilité. Un réglage ACTIVÉ mais sans effet (ou peu visible) marque la section « Plus de
// réglages » repliée qui le contient et l'onglet de son étape quand elle n'est pas affichée ; un réglage simplement disponible, jamais.
// Le badge mène au réglage. Même source que la note « Sans effet » : conflicts(doc), testée sous Node (tests/node/conflicts.test.ts).
import type {Page} from '@playwright/test';
import {expect, fold as openFold, more as baseMore, openApp, tab, test, useFileEngine} from './support.js';

const toggle = (page: Page, k: string) => page.locator(`input[data-k="${k}"]`);
const set = async (page: Page, k: string, on: boolean) => { await toggle(page, k).setChecked(on); await expect(toggle(page, k)).toBeChecked({checked: on}); };
const MAP = 'fold-look-map';   // groupe « Éléments de la carte » (effets, calques…)
const more = async (page: Page, step: string) => step === 'look' ? openFold(page, MAP) : baseMore(page, step);
const summary = (page: Page) => page.locator(`#${MAP} > summary`);
const fold = async (page: Page) => { if (await page.locator(`#${MAP}`).evaluate(d => (d as HTMLDetailsElement).open)) await summary(page).click(); };
const allBadges = (page: Page) => page.locator('.cbadge');

test('badge : seulement pour un réglage activé mais sans effet ; section repliée, onglet, libellé, accès au réglage', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look'); await more(page, 'look');
  await expect(allBadges(page)).toHaveCount(0);                                          // document par défaut : aucun badge
  await set(page, 'style.layers.buildings', false);                                        // disponible seulement (aucun effet activé)
  await fold(page); await expect(allBadges(page)).toHaveCount(0);
  await more(page, 'look'); await set(page, 'style.effects.outline', true);                // activé et sans effet
  await expect(summary(page).locator('.cbadge')).toHaveCount(0);                          // section dépliée : la note suffit
  await fold(page);
  const b = summary(page).getByRole('img', {name: 'Effets, 1 réglage sans effet'});
  await expect(b).toBeVisible(); await expect(b).toHaveText('⚠ 1');
  await expect(page.getByRole('tab', {name: /L’allure/}).locator('.cbadge')).toHaveCount(0);   // étape affichée : pas de badge d'onglet
  await tab(page, 'story');
  const tb = page.getByRole('tab', {name: /L’allure/}).getByRole('img', {name: 'Effets, 1 réglage sans effet'});
  await expect(tb).toBeVisible();
  await tb.click();                                                                        // le badge mène au réglage
  await expect(page.locator('#tab-look')).toHaveClass(/\bon\b/);
  await expect(page.locator(`#${MAP}`)).toHaveJSProperty('open', true);
  await expect(toggle(page, 'style.effects.outline')).toBeFocused();
  await expect(page.locator('.field-flash')).toHaveCount(1);
  await set(page, 'style.effects.dots', true);                                             // deuxième conflit dans la même section
  await fold(page); await expect(summary(page).getByRole('img', {name: 'Effets, 2 réglages sans effet'})).toHaveText('⚠ 2');
  await more(page, 'look'); await set(page, 'style.layers.buildings', true);               // bâtiments affichés : le contour l'emporte encore sur les pointillés
  await fold(page); await expect(summary(page).getByRole('img', {name: 'Effets, 1 réglage sans effet'})).toBeVisible();
  await more(page, 'look'); await set(page, 'style.effects.outline', false);               // corrigé : plus de badge
  await fold(page); await expect(allBadges(page)).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test('badge « peu visible » : lueur sur un papier clair', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await page.evaluate(() => (window as any).__cms.applyAmbiance('souvenir'));
  await tab(page, 'look'); await more(page, 'look'); await set(page, 'style.effects.glow', true); await fold(page);
  await expect(summary(page).getByRole('img', {name: 'Effets, 1 réglage peu visible'})).toHaveClass(/faint/);
  await summary(page).locator('.cbadge').click();                                           // le badge ouvre la section sur le réglage
  await expect(page.locator(`#${MAP}`)).toHaveJSProperty('open', true);
  await expect(toggle(page, 'style.effects.glow')).toBeFocused();
  expect(pageErrors).toEqual([]);
});

test('mention de partage à côté du bouton', async ({page}) => {
  await openApp(page, {consent: true, welcomed: true});
  await tab(page, 'object'); await more(page, 'object');
  const btn = page.getByRole('button', {name: 'Copier le lien de l’affiche'.replace('’', "'")});
  await expect(btn).toHaveAccessibleDescription('Ce lien contient le lieu et les textes.');
  await expect(page.locator('#share-note')).toBeVisible();
});
