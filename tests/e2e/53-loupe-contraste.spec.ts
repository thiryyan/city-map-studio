// Parcours 53 : loupe de « Voir l'affiche seule » (#90) dans les quatre thèmes de l'interface : les commandes sur verre sombre (« Ajuster
// à l'écran », « Revenir aux réglages », « Mise au net… ») et la consigne restent lisibles (contraste ≥ 4,5:1, fond composé sur blanc :
// le pire cas pour un texte clair sur verre translucide). Régression : en thèmes Clair et Papier, texte sombre sur fond sombre.
import {expect, openApp, test, useFileEngine} from './support.js';

test('loupe de l\'aperçu : commandes lisibles dans chaque thème', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  const bad: string[] = [];
  for (const theme of ['', 'clair', 'papier', 'minuit']) {
    await page.evaluate(t => t ? localStorage.setItem('cms:uiTheme', t) : localStorage.removeItem('cms:uiTheme'), theme); await page.reload();
    await page.waitForFunction(() => !!(window as any).__cms?.doc && document.getElementById('poster')); await useFileEngine(page);
    await page.locator('#btn-clean').click();
    const exit = page.locator('#clean-exit'); await expect(exit).toBeVisible();
    await exit.press('+'); await expect(page.locator('#clean-zoom')).toBeVisible();
    await page.evaluate(() => { document.getElementById('zoom-sharp-badge')!.hidden = false; });   // le badge n'est affiché que pendant la mise au net
    const ratios = await page.evaluate(() => {
      const rgba = (s: string) => (s.match(/[\d.]+/g) || []).map(Number), lin = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
      const L = ([r, g, b]: number[]) => 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!);
      return ['#btn-zoom-fit', '#btn-zoom-exit', '#zoom-sharp-badge', '#clean-exit span'].map(sel => {
        const cs = getComputedStyle(document.querySelector(sel)!), [r, g, b, a = 1] = rgba(cs.backgroundColor), fg = rgba(cs.color);
        const bg = [r!, g!, b!].map(c => c * a + 255 * (1 - a)), [l1, l2] = [L(fg), L(bg)].sort((x, y) => y - x);
        return [sel, (l1! + 0.05) / (l2! + 0.05)] as const;
      });
    });
    for (const [sel, r] of ratios) if (r < 4.5) bad.push(`${theme || 'sombre'} · ${sel} : ${r.toFixed(2)}:1`);
    await page.keyboard.press('Escape'); await expect(exit).toBeHidden();
  }
  expect(bad, 'contraste des commandes de la loupe').toEqual([]);
  expect(pageErrors).toEqual([]);
});
