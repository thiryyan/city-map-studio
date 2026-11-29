// Affiches de référence (#120) : une affiche par chemin de code du rendu (tests/browser/scenarios.ts), composée par le chemin
// de l'export (composeInto) à sa taille de référence (petit côté 310 px, proportions du format et de l'orientation), puis
// comparée pixel à pixel, sans tolérance, à l'image versionnée (refs/*.png).
// Les références ne valent que pour le Chromium de l'image Docker de Playwright fixée dans la CI (même version que
// @playwright/test). Un changement visuel voulu : régénération dans cette image (CONTRIBUTING.md), images relues dans la PR.
import {commands} from '@vitest/browser/context';
import {describe, expect, test} from 'vitest';
import {ILLUSTRATED, mapScenarios, type Scenario} from './scenarios.js';
import {baseState, compose, patched, sizeOf, withAmbiance, withIllustration} from './support.js';

const UPDATE = import.meta.env.VITE_UPDATE_REFS === '1';
const refs = import.meta.glob('./refs/*.png', {query: '?url', import: 'default', eager: true}) as Record<string, string>;
const slug = (name: string) => name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
const fileOf = (name: string) => `refs/${slug(name)}.png`;

async function docOf(s: Scenario, illustrated: boolean) {
  const base = illustrated ? await withIllustration(baseState()) : baseState();
  return s.ambiance ? withAmbiance(base, s.ambiance) : patched(base, s.patch);
}
async function pixelsOf(url: string) {
  const bmp = await createImageBitmap(await (await fetch(url)).blob());
  const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
  const ctx = cv.getContext('2d', {willReadFrequently: true})!; ctx.drawImage(bmp, 0, 0);
  return ctx.getImageData(0, 0, cv.width, cv.height);
}
const png = (cv: HTMLCanvasElement) => cv.toDataURL('image/png').split(',')[1];

describe('affiches de référence', () => {
  const all: [Scenario, boolean][] = [...mapScenarios().map(s => [s, false] as [Scenario, boolean]), ...ILLUSTRATED.map(s => [s, true] as [Scenario, boolean])];
  test('noms de fichier distincts, aucune image en trop dans refs/', () => {
    expect(new Set(all.map(([s]) => slug(s.name))).size).toBe(all.length);
    if (!UPDATE) expect(Object.keys(refs).sort()).toEqual(all.map(([s]) => './' + fileOf(s.name)).sort());
  });
  test.each(all)('$0.name', async (s, illustrated) => {
    const doc = await docOf(s, illustrated), [w, h] = sizeOf(doc), cv = await compose(doc, w, h);
    if (UPDATE) { await (commands as any).writeFixture(fileOf(s.name), png(cv)); return; }
    const url = refs['./' + fileOf(s.name)];
    expect(url, `référence absente : ${fileOf(s.name)} (npm run test:refs pour la créer)`).toBeTruthy();
    const want = await pixelsOf(url), got = cv.getContext('2d')!.getImageData(0, 0, w, h);
    let differing = want.width === w && want.height === h ? 0 : w * h;
    for (let i = 0; !differing && i < want.data.length; i += 4)
      if (want.data[i] !== got.data[i] || want.data[i + 1] !== got.data[i + 1] || want.data[i + 2] !== got.data[i + 2] || want.data[i + 3] !== got.data[i + 3]) differing = -1;
    if (differing) {   // l'image obtenue va dans refs/actual/ (ignoré par git ; artefact de la CI) : c'est aussi la nouvelle référence si l'écart est voulu
      await (commands as any).writeFixture(`refs/actual/${slug(s.name)}.png`, png(cv));
      if (differing < 0) for (let i = 0, n = 0; i < want.data.length; i += 4) if (want.data[i] !== got.data[i] || want.data[i + 1] !== got.data[i + 1] || want.data[i + 2] !== got.data[i + 2] || want.data[i + 3] !== got.data[i + 3]) differing = ++n;
    }
    expect(differing, `${differing} pixels différents de ${fileOf(s.name)} (${want.width} × ${want.height} attendu, ${w} × ${h} obtenu)`).toBe(0);
  });
});
