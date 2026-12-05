// Parcours 45 (#187, lot 6) : trame en demi-teinte dans « Effets » : l'effet change l'aperçu et déplie ses réglages (départ, taille des
// points, étendue) ; chaque réglage écrit le document et redessine ; relecture ; annulation.
import {expect, fold, more, openApp, settled, state, tab, test, useFileEngine} from './support.js';

test('trame en demi-teinte : effet, départ, taille, étendue, relecture, annulation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look'); await more(page, 'look'); await fold(page, 'fold-more-fx');
  await settled(page);
  await expect(page.locator('#halftone-from')).toHaveCount(0);
  const shot = () => page.locator('#poster').screenshot();
  let before = await shot();
  await page.getByRole('checkbox', {name: /Trame en demi-teinte/}).check();
  await expect.poll(() => state(page, 'st.style.effects.halftone')).toBe(true);
  await expect.poll(async () => (await shot()).equals(before)).toBe(false);
  await settled(page);

  before = await shot();
  await page.getByRole('group', {name: 'Départ de la trame'}).getByRole('button', {name: 'Autour du repère'}).click();
  await expect.poll(() => state(page, 'st.style.halftone.from')).toBe('marker');
  await expect.poll(async () => (await shot()).equals(before)).toBe(false);
  await settled(page);
  await page.locator('input[data-k="style.halftone.size"]').fill('2');
  await expect.poll(() => state(page, 'st.style.halftone.size')).toBe(2);
  await settled(page);
  await page.locator('input[data-k="style.halftone.reach"]').fill('45');
  await expect.poll(() => state(page, 'st.style.halftone.reach')).toBe(45);
  await expect(page.locator('output[for="slider-halftone-reach"]')).toHaveText('45 %');
  await settled(page);

  await tab(page, 'object');
  const fx = page.locator('#changes-list li', {hasText: 'Effets de tracé'});
  await expect(fx).toContainText('Trame en demi-teinte'); await expect(fx).toContainText('trame autour du repère, points × 2.00, étendue 45 %');
  await tab(page, 'look');
  const undo = page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'});
  await undo.click(); await expect.poll(() => state(page, 'st.style.halftone.reach')).toBe(30);
  await undo.click(); await expect.poll(() => state(page, 'st.style.halftone.size')).toBe(1);
  await undo.click(); await expect.poll(() => state(page, 'st.style.halftone.from')).toBe('edges');
  await undo.click(); await expect.poll(() => state(page, 'st.style.effects.halftone')).toBe(false);
  expect(pageErrors).toEqual([]);
});
