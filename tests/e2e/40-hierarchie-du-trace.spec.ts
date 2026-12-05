// Parcours 40 (#187) : hiérarchie du tracé dans « Éléments de la carte » : épaisseur par famille de voies, densité, bout du trait.
// Chaque réglage s'écrit dans le document et s'annule ; « Chemins » se masque quand la densité les retire.
import {expect, fold, openApp, settled, state, tab, test, useFileEngine} from './support.js';

test('hiérarchie du tracé : curseurs, densité, bout du trait, annulation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look'); await fold(page, 'fold-look-map');
  const density = page.getByRole('group', {name: 'Densité du tracé'}), cap = page.getByRole('group', {name: 'Bout du trait'});
  const undo = page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'});
  await expect(density.getByRole('button', {name: 'Complète'})).toHaveAttribute('aria-pressed', 'true');
  await settled(page);

  await page.locator('input[data-k="style.trace.major"]').fill('2');
  await expect.poll(() => state(page, 'st.style.trace.major')).toBe(2);

  await density.getByRole('button', {name: 'Essentielle'}).click();
  await expect.poll(() => state(page, 'st.style.trace.density')).toBe('essential');
  await expect(density.getByRole('button', {name: 'Essentielle'})).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('input[data-k="style.trace.path"]')).toBeHidden();   // chemins retirés : leur épaisseur est sans objet
  await settled(page);

  await cap.getByRole('button', {name: 'Net'}).click();
  await expect.poll(() => state(page, 'st.style.trace.cap')).toBe('butt');
  await settled(page);

  await undo.click();
  await expect.poll(() => state(page, 'st.style.trace.cap')).toBe('round');
  await expect(cap.getByRole('button', {name: 'Arrondi'})).toHaveAttribute('aria-pressed', 'true');
  expect(await state(page, 'st.style.trace.density')).toBe('essential');

  await density.getByRole('button', {name: 'Complète'}).click();
  await expect(page.locator('input[data-k="style.trace.path"]')).toBeVisible();
  expect(pageErrors).toEqual([]);
});
