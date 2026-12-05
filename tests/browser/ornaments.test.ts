// Ornements (#187, lot 15) sur l'affiche composée : chaque ornement change l'affiche, dans la carte seulement ; les quatre roses diffèrent
// entre elles ; la bordure graduée est sans effet sur une carte tournée ; cartouche absent d'un cœur. Oracles relatifs.
import {describe, expect, test} from 'vitest';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {geom} from '../../src/render/layout.js';
import {compose, referenceDocs, sizeOf} from './support.js';

const docs = new Map(referenceDocs()), base = docs.get('gabarit-souvenir')!;
const edit = (d0: PosterDoc, f: (d: PosterDoc) => void): PosterDoc => { const d = JSON.parse(JSON.stringify(d0)) as PosterDoc; d.style.texture = 'none'; f(d); return d; };
const px = async (d: PosterDoc) => { const [w, h] = sizeOf(d); return (await compose(d, w, h)).getContext('2d')!.getImageData(0, 0, w, h).data; };
const same = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.length === b.length && a.every((x, i) => x === b[i]);
/** Pixels différents dans le cadre de la carte / hors du cadre */
function split(a: Uint8ClampedArray, b: Uint8ClampedArray, d: PosterDoc) {
  const [w, h] = sizeOf(d), r = geom(d, w, h).places[0]!.rect; let inn = 0, out = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (a[i] === b[i] && a[i + 1] === b[i + 1] && a[i + 2] === b[i + 2]) continue;
    if (x >= r.x - 1 && x <= r.x + r.w + 1 && y >= r.y - 1 && y <= r.y + r.h + 1) inn++; else out++; }
  return {inn, out};
}

describe('ornements du lot 15', () => {
  test('bordure graduée, cartouche, légende : chacun change la carte, rien hors du cadre', async () => {
    const off = edit(base, () => {}), a = await px(off);
    for (const k of ['neatline', 'cartouche', 'legend'] as const) {
      const on = edit(base, d => { d.style.ornaments[k] = true; }), s = split(a, await px(on), on);
      expect(s.inn, k).toBeGreaterThan(200); expect(s.out, k).toBe(0);
    }
  });
  test('quatre roses des vents, toutes différentes', async () => {
    const imgs = await Promise.all((['marine', 'old', 'minimal', 'star'] as const).map(st => px(edit(base, d => { d.style.ornaments.compass = true; d.style.ornaments.compassStyle = st; }))));
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) expect(same(imgs[i]!, imgs[j]!), `${i}/${j}`).toBe(false);
  });
  test('bordure graduée sans effet sur une carte tournée ; cartouche sans effet sur un cœur', async () => {
    const turned = (n: boolean) => edit(base, d => { d.places.bearing = 30; d.style.ornaments.neatline = n; });
    expect(same(await px(turned(false)), await px(turned(true)))).toBe(true);
    const heart = docs.get('gabarit-heart')!, h = (c: boolean) => edit(heart, d => { d.style.ornaments.cartouche = c; });
    expect(same(await px(h(false)), await px(h(true)))).toBe(true);
  });
  test('graduations et bordure graduée : les valeurs passent dans la bordure (pas de doublon au bord)', async () => {
    const g = await px(edit(base, d => { d.style.ornaments.grid = true; })), gn = await px(edit(base, d => { d.style.ornaments.grid = true; d.style.ornaments.neatline = true; }));
    expect(same(g, gn)).toBe(false);
  });
});
