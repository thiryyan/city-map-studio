// Parcours 42 (#187) : réglages par calque dans « Calques » : traitement (aplat, hachures, pointillés, contour) écrit
// les effets de tracé, intensité, couleur ; un calque masqué replie ses réglages ; annulation.
import {expect, fold, more, openApp, settled, state, tab, test, useFileEngine} from './support.js';

test('calques : traitement, intensité, couleur, masquage, annulation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look'); await more(page, 'look'); await fold(page, 'fold-more-layers');
  const water = page.getByRole('group', {name: 'Traitement : Eau'});
  await expect(water.getByRole('button', {name: 'Aplat'})).toHaveAttribute('aria-pressed', 'true');
  await settled(page);

  await water.getByRole('button', {name: 'Contour'}).click();
  await expect.poll(() => state(page, 'st.style.effects.waterOutline')).toBe(true);
  await water.getByRole('button', {name: 'Hachures'}).click();
  await expect.poll(() => state(page, '[st.style.effects.hatch, st.style.effects.waterOutline]')).toEqual([true, false]);

  const bld = page.getByRole('group', {name: 'Traitement : Bâtiments'});
  await bld.getByRole('button', {name: 'Pointillés'}).click();
  await expect.poll(() => state(page, '[st.style.effects.dots, st.style.effects.outline]')).toEqual([true, false]);
  await settled(page);

  await page.locator('input[data-k="style.layerTone.parks"]').fill('0.5');
  await expect.poll(() => state(page, 'st.style.layerTone.parks')).toBe(0.5);
  await expect(page.locator('output[for="slider-tone-parks"]')).toHaveText('50 %');
  await settled(page);

  await page.locator('#color-water').fill('#123456');
  await expect.poll(() => state(page, 'st.style.colors.water')).toBe('#123456');
  await settled(page);

  await page.getByRole('checkbox', {name: 'Afficher les bâtiments'}).uncheck();
  await expect(page.locator('#tr-buildings')).toHaveCount(0);
  await expect(page.locator('#slider-tone-buildings')).toHaveCount(0);
  await settled(page);

  const undo = page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'});
  await undo.click(); await expect(page.locator('#tr-buildings')).toBeVisible();
  await undo.click(); await expect.poll(() => state(page, 'st.style.colors.water')).not.toBe('#123456');
  await undo.click(); await expect.poll(() => state(page, 'st.style.layerTone.parks')).toBe(1);
  expect(pageErrors).toEqual([]);
});
