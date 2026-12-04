// Parcours 33 : en Modification, + et − agrandissent l'affiche entière (zoom de la vue) ; l'indication du haut s'efface.
import {expect, openApp, test, useFileEngine} from './support.js';

test('Modification : + et − zooment la vue entière, déplacer la vue, retour à la sortie', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const width = () => page.evaluate(() => document.getElementById('poster')!.getBoundingClientRect().width);
  const mapZoom = () => page.evaluate(() => (window as any).__cms.doc.places.zoom);
  const edit = () => page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^(Modifier|Terminer)/});
  const z0 = await mapZoom(), wRead = await width();
  await edit().tap();
  await page.waitForTimeout(600);   // le panneau se réduit : la scène (donc l'affiche) change de taille
  const w0 = await width();
  await expect(page.locator('#toast')).toHaveClass(/show/); await expect(page.locator('#toast')).toContainText('Carte ·');   // l'indication est un message bref (#182)
  await page.locator('#btn-zoom-in').tap();
  await expect.poll(width).toBeGreaterThan(w0 * 1.4);
  expect(await mapZoom()).toBe(z0);   // la carte elle-même n'a pas changé de zoom
  await expect(page.locator('#btn-pan')).toBeVisible();
  // Déplacer la vue : le bouton active une couche qui fait glisser l'affiche
  const x0 = await page.evaluate(() => document.getElementById('poster')!.getBoundingClientRect().left);
  await page.locator('#btn-pan').tap();
  const L = (await page.locator('#pan-layer').boundingBox())!;
  await page.mouse.move(L.x + 200, L.y + 300); await page.mouse.down(); await page.mouse.move(L.x + 120, L.y + 300, {steps: 4}); await page.mouse.up();
  expect(await page.evaluate(() => document.getElementById('poster')!.getBoundingClientRect().left)).toBeLessThan(x0);
  await page.locator('#btn-zoom-out').tap();
  await expect.poll(async () => Math.abs((await width()) - w0)).toBeLessThan(1);
  await expect(page.locator('#btn-pan')).toBeHidden();
  // L'indication disparaît d'elle-même
  await expect(page.locator('#toast')).not.toHaveClass(/show/, {timeout: 8000});
  // Zoom puis fin de la modification : retour à la taille normale
  await page.locator('#btn-zoom-in').tap(); await page.locator('#btn-zoom-in').tap();
  await edit().tap();
  await expect.poll(async () => Math.abs((await width()) - wRead)).toBeLessThan(1);
  expect(pageErrors).toEqual([]);
});
