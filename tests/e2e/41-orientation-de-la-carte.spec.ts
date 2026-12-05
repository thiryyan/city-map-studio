// Parcours 41 (#187) : orientation de la carte dans « Éléments de la carte » : curseur, libellé du sens, « Nord en haut », annulation ;
// sur une carte tournée, le déplacement au clavier suit l'écran (flèche droite à 180° : vers l'ouest).
import {expect, fold, openApp, settled, state, tab, test, useFileEngine} from './support.js';

test('orientation : curseur, nord en haut, geste qui suit l\'écran, annulation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look'); await fold(page, 'fold-look-map');
  const slider = page.locator('input[data-k="places.bearing"]'), north = page.getByRole('button', {name: 'Nord en haut'});
  await expect(north).toBeDisabled(); await expect(page.locator('output[for="slider-bearing"]')).toHaveText('Nord en haut');
  await settled(page);

  await slider.fill('-45');
  await expect.poll(() => state(page, 'st.places.bearing')).toBe(-45);
  await expect(page.locator('output[for="slider-bearing"]')).toHaveText('45° vers l\'ouest');
  await expect(north).toBeEnabled();
  await north.click();
  await expect.poll(() => state(page, 'st.places.bearing')).toBe(0);
  await settled(page);

  await slider.fill('180'); await settled(page);
  const lon0 = await state<number>(page, 'st.places.center.lon');
  await page.locator('#vec-canvas').focus(); await page.keyboard.press('ArrowRight');
  await expect.poll(() => state<number>(page, 'st.places.center.lon')).toBeLessThan(lon0);   // nord en bas : la droite de l'écran est l'ouest
  await settled(page);

  const undo = page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'});
  await undo.click(); await expect.poll(() => state<number>(page, 'st.places.center.lon')).toBeCloseTo(lon0, 9);
  await undo.click(); await expect.poll(() => state(page, 'st.places.bearing')).toBe(0);
  expect(pageErrors).toEqual([]);
});
