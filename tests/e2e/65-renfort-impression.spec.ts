// Parcours 65 : renfort pour l'impression maison (L'objet › Rendu). « Aucun » par défaut ; un niveau rend le fichier exporté plus contrasté et plus
// sombre (par le Worker d'export, sur le site publié) sans toucher au blanc du papier ; l'aperçu à l'écran ne change pas ; le choix est enregistré
// avec l'affiche et relu dans « Rendu » (réglages modifiés).
import {readFileSync} from 'node:fs';
import {expect, openApp, state, tab, test, useFileEngine} from './support.js';

/** Luminance moyenne, écart-type et premier pixel d'un PNG, lus dans la page (décodage du navigateur) */
const stats = (page: import('@playwright/test').Page, file: string) => page.evaluate(async b64 => {
  const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const bmp = await createImageBitmap(new Blob([u], {type: 'image/png'})), cv = new OffscreenCanvas(bmp.width, bmp.height), x = cv.getContext('2d', {willReadFrequently: true})!;
  x.drawImage(bmp, 0, 0); const d = x.getImageData(0, 0, bmp.width, bmp.height).data; let s = 0, s2 = 0, n = 0;
  for (let i = 0; i < d.length; i += 16) { const l = (0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!) / 255; s += l; s2 += l * l; n++; }
  const m = s / n; return {mean: m, sd: Math.sqrt(s2 / n - m * m), corner: [d[0], d[1], d[2]], w: bmp.width, h: bmp.height};
}, readFileSync(file).toString('base64'));

test('renfort pour l\'impression : fichier plus contrasté, aperçu inchangé, choix enregistré', async ({page, pageErrors}) => {
  test.setTimeout(150_000);
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await tab(page, 'object');
  await page.locator('#format-seg [data-v="10x15"]').click();
  const exportOnce = async () => {
    const [dl] = await Promise.all([page.waitForEvent('download', {timeout: 60000}), page.getByRole('button', {name: /^Exporter l.affiche HD\s+·/}).click()]);
    const out = await stats(page, (await dl.path())!);
    await page.getByRole('button', {name: /Masquer l.aperçu/}).click();
    return out;
  };

  // par défaut : aucun renfort, quatre niveaux proposés
  await expect(page.locator('#boost-seg button')).toHaveText(['Aucun', 'Léger', 'Marqué', 'Fort']);
  await expect(page.locator('#boost-seg [data-v="none"]')).toHaveAttribute('aria-pressed', 'true');
  expect(await state(page, 'st.output.boost')).toBe('none');
  const base = await exportOnce();
  expect([base.w, base.h]).toEqual([1181, 1772]);
  const preview = () => page.evaluate(() => ['cv-under', 'vec-canvas', 'cv-over'].map(id => (document.getElementById(id) as HTMLCanvasElement).toDataURL()).join('|'));   // les trois canevas de l'aperçu
  const before = await preview();

  // « Marqué » : enregistré, annoncé, fichier plus contrasté et plus sombre ; le papier blanc reste blanc
  await page.locator('#boost-seg [data-v="medium"]').click();
  await expect(page.locator('#boost-seg [data-v="medium"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#fold-render')).toContainText('renfort marqué');
  expect(await state(page, 'st.output.boost')).toBe('medium');
  const boosted = await exportOnce();
  expect(boosted.sd, 'plus de contraste').toBeGreaterThan(base.sd + 0.005);
  expect(boosted.mean, 'plus sombre en moyenne').toBeLessThan(base.mean);
  expect(boosted.corner, 'blanc du papier intact').toEqual(base.corner);
  expect(await preview(), 'l\'aperçu à l\'écran ne change pas').toBe(before);

  // retour à « Aucun » : le même fichier qu'au départ (rien ne reste du renfort)
  await page.locator('#boost-seg [data-v="none"]').click();
  const again = await exportOnce();
  expect(again.mean).toBeCloseTo(base.mean, 4); expect(again.sd).toBeCloseTo(base.sd, 4);
  expect(pageErrors).toEqual([]);
});
