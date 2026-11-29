// Parcours 9 : annuler / rétablir, y compris après un rechargement (historique conservé, #16).
import {expect, openApp, tab, test, useFileEngine} from './support.js';

test('annuler et rétablir survivent à un rechargement', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const st = <T,>(expr: string) => page.evaluate(`(()=>{const st=__cms.st; return ${expr}})()`) as Promise<T>;

  // Au départ : rien à annuler ni à rétablir
  await expect(page.locator('#bUndo')).toBeDisabled(); await expect(page.locator('#bRedo')).toBeDisabled();

  // Trois réglages successifs, chacun une étape d'historique
  await tab(page, 'style');
  await page.locator('#ambiances [data-v=nuit]').click();
  await expect.poll(() => st('st.theme')).toBe('neon');
  await page.waitForTimeout(1700);   // l'ambiance fige son étape, puis un temps de calme (1,5 s) absorbe les recentrages de la carte
  await tab(page, 'textes'); await page.locator('input[data-k="texts.title"]').fill('Tours'); await page.waitForTimeout(500);
  await page.locator('input[data-k="texts.subtitle"]').fill('Indre-et-Loire'); await page.waitForTimeout(500);
  await expect(page.locator('#bUndo')).toBeEnabled();

  // Annuler deux fois : le sous-titre, puis le titre, reviennent
  await page.locator('#bUndo').click();
  await expect.poll(() => st('st.texts.subtitle')).toBe('Val de Loire • France');
  await page.locator('#bUndo').click();
  await expect.poll(() => st('st.texts.title')).toBe('Blois');
  expect(await st('st.theme')).toBe('neon');                // l'ambiance, elle, est conservée
  await expect(page.locator('#bRedo')).toBeEnabled();

  // Rechargement : l'affiche, l'historique et le bouton Rétablir sont repris
  await page.waitForTimeout(600);   // enregistrement différé
  await page.reload(); await page.waitForFunction(() => (window as any).__cms?.st);
  await expect(page.locator('#bUndo')).toBeEnabled(); await expect(page.locator('#bRedo')).toBeEnabled();
  expect(await st('[st.texts.title, st.theme]')).toEqual(['Blois', 'neon']);

  // Rétablir puis annuler encore, après rechargement
  await page.locator('#bRedo').click();
  await expect.poll(() => st('st.texts.title')).toBe('Tours');
  await page.locator('#bUndo').click();
  await expect.poll(() => st('st.texts.title')).toBe('Blois');
  // Annuler jusqu'au bout : retour à l'ambiance de départ
  for (let i = 0; i < 5 && await page.locator('#bUndo').isEnabled(); i++) { await page.locator('#bUndo').click(); await page.waitForTimeout(200); }
  expect(await st('st.theme')).toBe('souvenir');
  expect(pageErrors).toEqual([]);
});
