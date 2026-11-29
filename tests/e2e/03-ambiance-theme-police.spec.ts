// Parcours 3 : ambiance, thème, police : chaque choix change l'affiche, et « Annuler » rétablit l'état.
import {expect, openApp, tab, test, useFileEngine} from './support.js';

/** Empreinte de l'affiche composée (petite taille) : change dès qu'un pixel change */
const poster = (page: import('@playwright/test').Page) => page.evaluate(async () => {
  const r = await (window as any).__cms.composePoster(155, 219), d = r.canvas.getContext('2d').getImageData(0, 0, 155, 219).data;
  let s = 0; for (let i = 0; i < d.length; i += 4) s = (s * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) % 1000000007; return s;
});

test('ambiance, thème et police changent l\'affiche et s\'annulent', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const st = <T,>(expr: string) => page.evaluate(`(()=>{const st=__cms.doc; return ${expr}})()`) as Promise<T>;
  const p0 = await poster(page), start = await st<string>('JSON.stringify([st.style.theme, st.style.typography.font, st.style.layout])');

  // Style › ambiance : applique thème, gabarit, repère et papier d'un coup
  await tab(page, 'style');
  await page.locator('#ambiances [data-v=voyage]').click();
  await expect.poll(() => st('[st.style.theme, st.style.layout, st.style.markerStyle, st.style.texture]')).toEqual(['terracotta', 'travel', 'pin', 'kraft']);
  const p1 = await poster(page); expect(p1).not.toBe(p0);

  // Thème : section dépliée, filtre par catégorie (Sombres), puis choix d'une pastille
  await page.locator('#themeBox > summary').click();
  await page.locator('#themeCats .chip', {hasText: 'Sombres'}).click();
  const dark = page.locator('#themes .theme:visible'); expect(await dark.count()).toBeGreaterThan(0);
  await expect(page.locator('#themes .theme[data-v=night]')).toBeVisible();
  await page.locator('#themes .theme[data-v=night]').click();
  await expect.poll(() => st('st.style.theme')).toBe('night');
  expect(await st('st.style.colors.land === __cms.THEMES.night.c.land')).toBe(true);
  const p2 = await poster(page); expect(p2).not.toBe(p1);
  await page.locator('#themeCats .chip', {hasText: 'Tous'}).click();

  // Gabarit
  await page.locator('#layouts .card[data-v=heart]').click();
  await expect.poll(() => st('st.style.layout')).toBe('heart');

  // Polices : onglet Textes › Plus de réglages ; catégorie Manuscrites, puis une police
  await tab(page, 'textes');
  await page.locator('#textMore > summary').click();
  await page.locator('#fontCats .chip', {hasText: 'Manuscrites'}).click();
  const script = page.locator('#fontSeg button:visible').first(); await expect(script).toBeVisible();
  const key = await script.getAttribute('data-v');
  await script.click();
  await expect.poll(() => st('st.style.typography.font')).toBe(key);
  const p3 = await poster(page); expect(p3).not.toBe(p2);

  // Annuler ×N : retour à l'état de départ, affiche identique
  for (let i = 0; i < 12 && await st<string>('JSON.stringify([st.style.theme, st.style.typography.font, st.style.layout])') !== start; i++) {
    await page.locator('#bUndo').click(); await page.waitForTimeout(150);
  }
  expect(await st('JSON.stringify([st.style.theme, st.style.typography.font, st.style.layout])')).toBe(start);
  expect(await poster(page)).toBe(p0);
  await expect(page.locator('#bRedo')).toBeEnabled();
  expect(pageErrors).toEqual([]);
});
