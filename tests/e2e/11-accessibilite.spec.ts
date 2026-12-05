// Parcours 11 : barre d'étapes au clavier (motif ARIA tablist) et ordre de tabulation. Noms accessibles, textes de remplacement, contraste et
// identifiants uniques : audit axe-core du parcours 19.
import {expect, openApp, test} from './support.js';

const STEPS = ['story', 'place', 'look', 'object'] as const;

test('accessibilité : barre d\'étapes au clavier (tablist) et ordre de tabulation', async ({page}) => {
  await openApp(page, {consent: true, welcomed: true});
  const tabs = page.locator('#tabs').getByRole('tab');   // la barre des étapes (la section « Inspirez-moi » a ses propres onglets)
  await expect(tabs).toHaveCount(4);
  await expect(page.locator('#tabs [role=tab][tabindex="0"]')).toHaveCount(1);
  await page.locator('#tabs [role=tab][aria-selected=true]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#tabs [role=tab][aria-selected=true]')).toHaveAttribute('id', 'tb-place');
  // Tab sort de la barre vers le contenu de l'étape (un seul arrêt dans la barre)
  await page.keyboard.press('Tab');
  const inTabs = await page.evaluate(() => !!document.activeElement?.closest('[role=tablist]'));
  expect(inTabs, 'un seul arrêt de tabulation dans la barre').toBe(false);
  // Chaque panneau d'étape est relié à son onglet
  for (const s of STEPS) await expect(page.locator(`#tb-${s}`)).toHaveAttribute('aria-controls', `tab-${s}`);
});
