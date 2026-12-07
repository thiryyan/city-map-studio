// Parcours 60 (#197) : typographie type et réglage par texte (police, graisse, couleur, ombre floue, contour) ; cadre de la carte (trait, fondu, ombre) ;
// loupe déplaçable à la main en Modification. Les réglages se lisent dans le document et se voient sur l'affiche.
import type {Page} from '@playwright/test';
import {expect, fold, more, openApp, settled, setIntent, state, tab, test, useFileEngine} from './support.js';

const shot = (page: Page) => page.locator('#poster').screenshot();
async function openTexts(page: Page) {
  await tab(page, 'look'); await more(page, 'look'); await fold(page, 'fold-more-texts'); await fold(page, 'fold-typo-types'); await fold(page, 'fold-typo-lines'); await settled(page);
}

test('typographie type puis réglage d\'un texte : police, graisse, ombre floue, contour, retour au type', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await openTexts(page);
  const before = await shot(page);
  await page.locator('#typo-types [data-v="neon"]').click();
  await expect.poll(() => state(page, 'st.style.typography.type')).toBe('neon');
  expect(await state(page, 'st.style.typography.font + "|" + st.style.typography.fontTitle')).toBe('jost|bebas');
  expect(await state(page, 'st.style.typography.all.shadow.blur')).toBeGreaterThan(0);
  await expect.poll(async () => (await shot(page)).equals(before)).toBe(false);
  // un texte s'écarte du type : police, graisse grasse, contour réglé ; la dédicace n'est pas touchée
  await page.locator('#ts-keys [data-v="title"]').click();
  await page.locator('#ts-font').selectOption('anton');
  await page.locator('#ts-weight [data-v="700"]').click();
  await page.locator('#ts-stroke-mode [data-v="custom"]').click();
  await expect.poll(() => state(page, 'JSON.stringify(st.style.typography.lines)')).toContain('"font":"anton"');
  expect(await state(page, 'st.style.typography.lines.title.weight')).toBe(700);
  expect(await state(page, 'st.style.typography.lines.title.stroke.w')).toBeGreaterThan(0);
  expect(await state(page, 'st.style.typography.lines.dedication === undefined')).toBe(true);
  await expect(page.locator('#ts-keys [data-v="title"]')).toContainText('•');
  // ombre : aucune pour ce texte seulement
  await page.locator('#ts-shadow-mode [data-v="none"]').click();
  expect(await state(page, 'st.style.typography.lines.title.shadow')).toBeNull();
  expect(await state(page, 'st.style.typography.all.shadow !== null')).toBe(true);
  // police réellement dessinée : le titre sort avec la police choisie
  const fam = await page.evaluate(async () => {
    const seen: string[] = [], f = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (this: CanvasRenderingContext2D, t: string, ...a: number[]) { seen.push(this.font); return (f as any).call(this, t, ...a); };
    (window as any).__cms.redraw?.(); await new Promise(r => setTimeout(r, 600));
    CanvasRenderingContext2D.prototype.fillText = f; return seen.join('\n');
  });
  expect(fam).toContain('Anton');
  // retour au type
  await page.locator('#ts-reset').click();
  expect(await state(page, 'Object.keys(st.style.typography.lines).length')).toBe(0);
  expect(pageErrors).toEqual([]);
});

test('cadre de la carte : trait, fondu des bords, ombre portée, annulation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look'); await fold(page, 'fold-look-map'); await settled(page);
  await expect(page.locator('#slider-card-width')).toBeHidden();
  await expect(page.locator('#toast')).toHaveCSS('opacity', '0');   // l'info d'import de la ville ne doit pas figurer sur l'image de départ
  const before = await shot(page);
  for (const [v, why] of [['double', 'double'], ['dotted', 'points'], ['pencil', 'crayon'], ['corners', 'coins']] as const) {
    await page.locator(`#card-line [data-v="${v}"]`).click();
    await expect.poll(() => state(page, 'st.style.cardFrame.line'), why).toBe(v);
  }
  await expect(page.locator('#slider-card-width')).toBeVisible();
  await expect.poll(async () => (await shot(page)).equals(before)).toBe(false);
  const framed = await shot(page);
  await page.locator('#card-line [data-v="none"]').click();
  await expect.poll(async () => (await shot(page)).equals(framed)).toBe(false);
  await page.locator('#slider-card-fade').fill('20');
  await expect.poll(() => state(page, 'st.style.cardFrame.fade')).toBe(20);
  await expect.poll(async () => (await shot(page)).equals(before)).toBe(false);
  await page.locator('#card-shadow').check();
  await expect.poll(() => state(page, 'st.style.cardFrame.shadow')).toBe(true);
  // « Celui du gabarit » et fondu nul : l'affiche d'origine, pixel pour pixel
  await page.locator('#card-line [data-v="auto"]').click(); await page.locator('#slider-card-fade').fill('0'); await page.locator('#card-shadow').uncheck();
  await expect.poll(async () => (await shot(page)).equals(before), {timeout: 10_000}).toBe(true);
  expect(pageErrors).toEqual([]);
});

test('loupe : glisser le médaillon en Modification (place libre), flèches, Origine', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'place'); await fold(page, 'fold-loupe'); await settled(page);
  await page.locator('#loupe-on').check();
  await expect.poll(() => state(page, 'st.style.loupe.on')).toBe(true);
  await page.locator('#btn-loupe-move').click();
  await expect.poll(() => page.evaluate(() => document.getElementById('app')!.getAttribute('data-intent'))).toBe('loupe');
  const hit = page.locator('#hit-loupe'); await expect(hit).toBeVisible();
  const b0 = (await hit.boundingBox())!, x0 = b0.x + b0.width / 2, y0 = b0.y + b0.height / 2, P = (await page.locator('#poster').boundingBox())!;
  const dx = (P.x + P.width / 2 - x0) * 0.5, dy = (P.y + P.height * 0.35 - y0) * 0.5;   // vers l'intérieur de la carte : jamais contre un bord
  await expect(page.locator('#toast')).toHaveCSS('opacity', '0');
  const before = await shot(page);
  await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move(x0 + dx, y0 + dy, {steps: 8}); await page.mouse.up();
  await expect.poll(() => state(page, 'st.style.loupe.pos')).toBe('free');
  const f = await state<{x: number; y: number}>(page, 'st.style.loupe.free');
  expect(f.x).toBeGreaterThanOrEqual(0); expect(f.x).toBeLessThanOrEqual(1); expect(f.y).toBeGreaterThanOrEqual(0); expect(f.y).toBeLessThanOrEqual(1);
  await expect.poll(async () => (await shot(page)).equals(before)).toBe(false);
  await expect.poll(async () => { const b = (await hit.boundingBox())!; return Math.hypot(b.x + b.width / 2 - (x0 + dx), b.y + b.height / 2 - (y0 + dy)); }).toBeLessThan(12);   // le médaillon suit le geste
  // clavier : la flèche déplace, Origine revient à la place automatique
  await hit.focus(); const fx = f.x; await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
  await expect.poll(() => state<number>(page, 'st.style.loupe.free.x')).toBeLessThanOrEqual(fx);
  await page.keyboard.press('Home');
  await expect.poll(() => state(page, 'st.style.loupe.pos')).toBe('auto');
  expect(await state(page, 'st.style.loupe.free')).toBeNull();
  await setIntent(page, 'map');
  expect(pageErrors).toEqual([]);
});
