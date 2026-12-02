// Parcours 28 (#166, D10) : écrire sur l'affiche. Téléphone (Appareil S2x) : toucher choisit le texte, second toucher ouvre la barre
// d'écriture, champ au focus et nommé ; l'affiche suit chaque frappe ; ✓ valide (une étape d'historique), ✕ et le retour Android
// annulent ; ‹ › passent au texte voisin ; l'aperçu zoome sur le texte. Ordinateur : double-clic, barre ancrée sous le texte.
// L'émulation de Playwright n'affiche pas de clavier virtuel : la barre au-dessus du clavier et la rotation se vérifient par le parcours
// guidé de la procédure d'essais (docs/strategie-tests-ivv.md), sur l'Appareil S2x et un iPhone.
import type {Page} from '@playwright/test';
import {expect, openApp, state, test, useFileEngine} from './support.js';

const centerOf = (page: Page, kind: string) => page.evaluate(k => {
  const e = (window as any).__cms.journal.find((x: any) => x.kind === k), cv = document.getElementById('cv-over') as HTMLCanvasElement, r = document.getElementById('poster')!.getBoundingClientRect();
  return {x: r.left + (e.bbox.x1 + e.bbox.x2) / 2 * r.width / cv.width, y: r.top + (e.bbox.y1 + e.bbox.y2) / 2 * r.height / cv.height};
}, kind);
const bar = (page: Page) => page.getByRole('dialog', {name: /^(Titre|Sous-titre|Dédicace|Noms|Date)$/});
const field = (page: Page) => page.locator('#writer-in');
const edit = async (page: Page) => { await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^(Modifier|Terminer)/}).click(); await page.waitForTimeout(600); };

test('téléphone : choisir, écrire, valider (une étape), annuler, ‹ ›, retour Android, zoom de l’aperçu', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await page.waitForTimeout(1700);
  await edit(page);
  let at = await centerOf(page, 'title');
  await page.touchscreen.tap(at.x, at.y);
  await expect(page.locator('#text-sel')).toBeVisible(); await expect(bar(page)).toBeHidden();
  await page.touchscreen.tap(at.x, at.y);                                                     // second toucher : la barre
  await expect(bar(page)).toBeVisible(); await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveAccessibleName('Titre');
  await expect.poll(() => page.locator('#poster').evaluate(p => getComputedStyle(p).transform)).not.toBe('none');   // aperçu recadré sur le texte
  const h0 = await page.evaluate(() => (window as any).__cms.hist.past.length);
  await field(page).fill('Amboise');
  await expect.poll(() => state(page, 'st.texts.title')).toBe('Amboise');                     // l'affiche suit la frappe
  await page.getByRole('button', {name: 'Valider la saisie'}).click();
  await expect(bar(page)).toBeHidden();
  await expect.poll(() => page.locator('#poster').evaluate(p => getComputedStyle(p).transform)).toBe('none');
  await expect.poll(() => page.evaluate(() => (window as any).__cms.hist.past.length)).toBe(h0 + 1);   // une seule étape pour l'édition
  // Le texte reste choisi : un toucher rouvre la barre ; ✕ annule sans étape d'historique
  at = await centerOf(page, 'title'); await page.touchscreen.tap(at.x, at.y);
  await expect(field(page)).toHaveValue('Amboise');
  await field(page).fill('Chinon'); await page.getByRole('button', {name: 'Annuler la saisie'}).click();
  await expect.poll(() => state(page, 'st.texts.title')).toBe('Amboise');
  // ‹ › : texte voisin sans fermer la barre ; retour Android : annule l'édition en cours
  at = await centerOf(page, 'title'); await page.touchscreen.tap(at.x, at.y);
  await expect(page.getByRole('button', {name: 'Texte précédent'})).toBeDisabled();
  await page.getByRole('button', {name: 'Texte suivant'}).click();
  await expect(field(page)).toBeFocused(); await expect(page.locator('#writer-name')).not.toHaveText('Titre');
  const next = await page.locator('#writer-name').textContent(), k = {'Sous-titre': 'subtitle', 'Dédicace': 'dedication', 'Noms': 'names', 'Date': 'date'}[next!]!;
  const before = await state(page, `st.texts.${k}`);
  await field(page).fill('Texte provisoire');
  await expect.poll(() => state(page, `st.texts.${k}`)).toBe('Texte provisoire');
  await page.goBack();
  await expect(bar(page)).toBeHidden();
  await expect.poll(() => state(page, `st.texts.${k}`)).toBe(before);
  expect(pageErrors).toEqual([]);
});

test('ordinateur : double-clic, barre sous le texte, Entrée valide, Échap annule', async ({browser}) => {
  const ctx = await browser.newContext({viewport: {width: 1280, height: 900}}), page = await ctx.newPage();
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await page.waitForTimeout(1700); await edit(page);
  const at = await centerOf(page, 'title');
  await page.mouse.dblclick(at.x, at.y);
  await expect(bar(page)).toBeVisible(); await expect(field(page)).toBeFocused();
  await expect(page.locator('#writer')).toHaveClass(/anchored/);
  const w = (await page.locator('#writer').boundingBox())!; expect(w.y).toBeGreaterThan(at.y);   // sous la boîte du texte
  expect(await page.locator('#poster').evaluate(p => getComputedStyle(p).transform)).toBe('none');   // pas de zoom sur ordinateur
  await field(page).fill('Saumur'); await field(page).press('Enter');
  await expect(bar(page)).toBeHidden(); await expect.poll(() => state(page, 'st.texts.title')).toBe('Saumur');
  await page.mouse.dblclick(at.x, at.y); await field(page).fill('Tours'); await field(page).press('Escape');
  await expect.poll(() => state(page, 'st.texts.title')).toBe('Saumur');
  await ctx.close();
});

test('texte choisi : taille A− / A+ et « Position » dans la mini-barre (#167)', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await page.waitForTimeout(1700); await edit(page);
  const at = await centerOf(page, 'title'); await page.touchscreen.tap(at.x, at.y);
  await expect(page.locator('#text-minibar')).toBeVisible();
  const scale = () => state(page, 'st.style.typography.textScale.title');
  expect(await scale()).toBe(100);
  await page.locator('#btn-text-bigger').click(); await expect.poll(scale).toBe(110);
  await page.locator('#btn-text-smaller').click(); await page.locator('#btn-text-smaller').click(); await expect.poll(scale).toBe(90);
  // « Position » : texte non déplaçable (gabarit) → on propose de changer de gabarit
  await page.locator('#btn-text-move').click();
  await expect(page.locator('#toast')).toContainText('mise en page'); await page.locator('#toast button').click();
  await expect(page.locator('#layouts')).toBeVisible();
  expect(pageErrors).toEqual([]);
});
