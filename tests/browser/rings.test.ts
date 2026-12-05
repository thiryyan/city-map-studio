// Ondes de distance (#187, lot 17) : des cercles à la couleur du repère autour du repère, dans la carte seulement ; plus d'ondes, plus
// de trait ; les distances écrites ajoutent du texte. Oracles relatifs (rendu avec / sans).
import {describe, expect, test} from 'vitest';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {withScene} from '../../src/core/scene.js';
import {geom} from '../../src/render/layout.js';
import {compose, referenceDocs, sizeOf} from './support.js';

const base = new Map(referenceDocs()).get('gabarit-classic')!;
const edit = (f: (d: PosterDoc) => void): PosterDoc => { const d = JSON.parse(JSON.stringify(base)) as PosterDoc; d.style.texture = 'none'; f(d); return d; };
const px = async (d: PosterDoc) => { const [w, h] = sizeOf(d); return {w, h, p: (await compose(d, w, h)).getContext('2d')!.getImageData(0, 0, w, h).data}; };
/** Pixels changés par rapport au rendu sans ondes : dans la carte, hors de la carte */
const delta = (a: Uint8ClampedArray, b: Uint8ClampedArray, w: number, h: number, r: {x: number; y: number; w: number; h: number}) => {
  let inside = 0, out = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!) < 12) continue;
    if (x >= r.x - 1 && x <= r.x + r.w + 1 && y >= r.y - 1 && y <= r.y + r.h + 1) inside++; else out++; }
  return {inside, out};
};

describe('ondes de distance', () => {
  test('cercles dans la carte, rien au-dehors ; plus d\'ondes, plus de trait ; les distances ajoutent du texte', async () => {
    const off = await px(edit(() => {})), mk = (o: Partial<PosterDoc['style']['rings']>) => edit(d => { Object.assign(d.style.rings, {on: true, labels: false}, o); });
    const one = mk({count: 1}), r = withScene({doc: one, ui: {}}, () => geom(one, off.w, off.h)).places[0]!.rect;
    const d1 = delta(off.p, (await px(one)).p, off.w, off.h, r), d5 = delta(off.p, (await px(mk({count: 5}))).p, off.w, off.h, r);
    const dl = delta(off.p, (await px(mk({count: 5, labels: true}))).p, off.w, off.h, r);
    expect(d1.inside).toBeGreaterThan(200); expect(d1.out).toBe(0); expect(d5.out).toBe(0);
    expect(d5.inside).toBeGreaterThan(d1.inside * 2);
    expect(dl.inside).toBeGreaterThan(d5.inside);
  });
});
