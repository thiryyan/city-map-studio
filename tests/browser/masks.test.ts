// Masques d'effet de la lumière (#169, bloc A) : l'affiche rendue en noir et blanc par le MÊME chemin de composition (composeInto, mode `mask`).
// Vérifie : emprise identique à l'affiche (E3), noir et blanc purs, dorure seulement là où le dégradé doré s'applique, eau et lumières tirées
// des couches de la carte (moteur Fichier), jamais de papier ni d'image, variante nuit sombre. Les références pixel par masque
// (tests/browser/refs-masks/, une par gabarit doré et par effet) sont comparées quand elles existent ; elles se (re)génèrent dans l'image
// Docker de la CI : npm run test:refs:docker (VITE_UPDATE_REFS=1), puis relecture dans la pull request.
import {commands} from '@vitest/browser/context';
import {describe, expect, test} from 'vitest';
import {composeInto} from '../../src/render/compose.js';
import type {MaskKind} from '../../src/render/mask.js';
import {nightDoc} from '../../src/render/night.js';
import {lum} from '../../src/core/color.js';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {osm, referenceDocs, setupFonts, sizeOf} from './support.js';
import {loadFonts} from '../../src/render/fonts.js';

const UPDATE = import.meta.env.VITE_UPDATE_REFS === '1';
const refs = import.meta.glob('./refs-masks/*.png', {query: '?url', import: 'default', eager: true}) as Record<string, string>;
const docs = new Map(referenceDocs());

async function render(doc: PosterDoc, mask?: MaskKind, w?: number, h?: number) {
  await setupFonts();
  const {useLive} = await import('../../src/core/scene.js');
  useLive(doc, {}); await loadFonts();
  const [W, H] = w && h ? [w, h] : sizeOf(doc), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d', {willReadFrequently: true})!;
  composeInto(ctx, {doc, W, H, maps: [], osm, engine: 'file', mask});
  return {cv, px: ctx.getImageData(0, 0, W, H).data};
}
const stats = (px: Uint8ClampedArray) => {
  let white = 0, grey = 0, colored = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i] !== px[i + 1] || px[i + 1] !== px[i + 2]) colored++;
    else if (px[i] === 255) white++; else if (px[i] > 0) grey++;
  }
  return {white, grey, colored, total: px.length / 4};
};
const withFoil = (d: PosterDoc, on = true) => { const c = JSON.parse(JSON.stringify(d)) as PosterDoc; c.style.effects.foil = on; return c; };
const png = (cv: HTMLCanvasElement) => cv.toDataURL('image/png').split(',')[1];
const gabarits = [...docs].filter(([n]) => n.startsWith('gabarit-'));

describe('masque de dorure', () => {
  test('sans le réglage Dorure : le masque couvre quand même l\'encre', async () => {
    const {px} = await render(withFoil(docs.get('gabarit-souvenir')!, false), 'foil');
    expect(stats(px).white, 'reflet possible sur l\'encre').toBeGreaterThan(0);
  });
  test.each(gabarits)('%s doré : noir et blanc, du blanc sur l\'encre', async (name, doc) => {
    const {cv, px} = await render(withFoil(doc), 'foil'), s = stats(px);
    expect(s.colored, 'aucune couleur dans un masque').toBe(0);
    expect(s.white + s.grey, `${name} : de l'encre dorée (traits fins : niveaux de gris du lissage)`).toBeGreaterThan(50);
    expect(s.white / s.total, 'le masque reste une petite part de l\'affiche').toBeLessThan(0.4);
    const ref = refs[`./refs-masks/foil-${name}.png`];
    if (UPDATE) { await (commands as any).writeFixture(`refs-masks/foil-${name}.png`, png(cv)); return; }
    if (ref) {
      const bmp = await createImageBitmap(await (await fetch(ref)).blob()), c2 = document.createElement('canvas'); c2.width = bmp.width; c2.height = bmp.height;
      const x = c2.getContext('2d', {willReadFrequently: true})!; x.drawImage(bmp, 0, 0); const want = x.getImageData(0, 0, c2.width, c2.height).data;
      let diff = want.length === px.length ? 0 : -1; for (let i = 0; diff === 0 && i < px.length; i += 4) if (want[i] !== px[i]) diff = i;
      expect(diff, `${name} : écart avec la référence de masque`).toBe(0);
    }
  });
  test('même emprise que l\'affiche : le masque est blanc là où l\'affiche a de l\'encre', async () => {
    const d = withFoil(docs.get('gabarit-souvenir')!), [W, H] = sizeOf(d);
    const full = await render(d, undefined, W, H), mask = await render(d, 'foil', W, H);
    expect([mask.cv.width, mask.cv.height]).toEqual([full.cv.width, full.cv.height]);
    const paper = d.style.colors.paper; const pn = parseInt(paper.slice(1), 16);
    let white = 0, onPaper = 0;
    for (let i = 0; i < mask.px.length; i += 4) if (mask.px[i] === 255) { white++; if (full.px[i] === (pn >> 16 & 255) && full.px[i + 1] === (pn >> 8 & 255)) onPaper++; }
    expect(white).toBeGreaterThan(0);
    expect(onPaper / white, 'presque aucun blanc de masque sur du papier nu').toBeLessThan(0.02);
  });
});

describe('masques de la carte (moteur Fichier)', () => {
  const base = () => JSON.parse(JSON.stringify(docs.get('gabarit-souvenir')!)) as PosterDoc;
  test('eau : du blanc, sous l\'eau de l\'affiche', async () => {
    const d = base(), [W, H] = sizeOf(d), full = await render(d, undefined, W, H), m = await render(d, 'water', W, H), s = stats(m.px);
    expect(s.colored).toBe(0); expect(s.white).toBeGreaterThan(200);
    const w = parseInt(d.style.colors.water.slice(1), 16); let hit = 0, n = 0;
    for (let i = 0; i < m.px.length; i += 4) if (m.px[i] === 255) { n++; if (Math.abs(full.px[i] - (w >> 16 & 255)) < 8 && Math.abs(full.px[i + 2] - (w & 255)) < 8) hit++; }
    expect(hit / n, 'le blanc du masque d\'eau est de l\'eau (hors rues qui la franchissent et bords lissés)').toBeGreaterThan(0.7);
  });
  test('lumières : rues et bâtiments, distincts de l\'eau', async () => {
    const d = base(), [W, H] = sizeOf(d), l = await render(d, 'lights', W, H), w = await render(d, 'water', W, H);
    expect(stats(l.px).colored).toBe(0); expect(stats(l.px).white).toBeGreaterThan(500);
    let both = 0, lw = 0; for (let i = 0; i < l.px.length; i += 4) if (l.px[i] === 255) { lw++; if (w.px[i] === 255) both++; }
    expect(both / lw).toBeLessThan(0.1);
  });
  test('une affiche illustrée ne laisse aucune image dans le masque', async () => {
    const d = docs.get('illustration')!; const {px} = await render(d, 'lights');
    expect(stats(px).white).toBe(0);
  });
  test.each([['water'], ['lights']] as [MaskKind][])('référence du masque %s', async kind => {
    const {cv} = await render(base(), kind);
    if (UPDATE) await (commands as any).writeFixture(`refs-masks/${kind}-gabarit-souvenir.png`, png(cv));
  });
});

describe('variante nuit', () => {
  test.each([...docs].filter(([n]) => ['gabarit-souvenir', 'theme-encre', 'theme-nuit'].includes(n)))('%s : fond sombre, rues claires, même gabarit', (_n, doc) => {
    const n = nightDoc(doc);
    expect(lum(n.style.colors.paper)).toBeLessThan(0.1);
    expect(lum(n.style.colors.roadMajor)).toBeGreaterThan(0.4);
    expect(n.style.layout).toBe(doc.style.layout);
    expect(doc.style.colors.paper, 'le document d\'origine n\'est pas modifié').toBe(docs.get(_n)!.style.colors.paper);
  });
});
