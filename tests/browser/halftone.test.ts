// Trame en demi-teinte (#187, lot 6), sur l'affiche composée par le chemin de l'export : sans l'effet, affiche identique ; avec, le bord de
// la carte tourne au papier et son centre reste intact ; autour du repère, le repère reste intact et les coins tournent au papier.
import {describe, expect, test} from 'vitest';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {geom} from '../../src/render/layout.js';
import {compose, referenceDocs, sizeOf} from './support.js';

const base = new Map(referenceDocs()).get('gabarit-classic')!;
const edit = (f: (d: PosterDoc) => void): PosterDoc => { const d = JSON.parse(JSON.stringify(base)) as PosterDoc; f(d); return d; };
async function pixels(d: PosterDoc) { const [w, h] = sizeOf(d, 500), cv = await compose(d, w, h); return {w, h, px: cv.getContext('2d')!.getImageData(0, 0, w, h).data}; }
/** Part des pixels à la couleur du papier dans un carré de côté s centré en (x, y) */
function paper(p: {w: number; px: Uint8ClampedArray}, hex: string, x: number, y: number, s: number) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); let n = 0, k = 0;
  for (let j = Math.round(y - s / 2); j < y + s / 2; j++) for (let i = Math.round(x - s / 2); i < x + s / 2; i++) { const o = (j * p.w + i) * 4; k++; if (Math.abs(p.px[o]! - r!) + Math.abs(p.px[o + 1]! - g!) + Math.abs(p.px[o + 2]! - b!) <= 4) n++; }
  return n / k;
}
const same = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.length === b.length && a.every((x, i) => x === b[i]);

describe('trame en demi-teinte', () => {
  test('réglages de la trame sans l\'effet : affiche identique au pixel près', async () => {
    expect(same((await pixels(base)).px, (await pixels(edit(d => { d.style.halftone = {from: 'marker', size: 2, reach: 50}; }))).px)).toBe(true);
  });
  test('depuis les bords : bord de la carte au papier, centre intact', async () => {
    const d = edit(d => { d.style.effects.halftone = true; d.style.halftone.reach = 40; }), [w, h] = sizeOf(d, 500), r = geom(d, w, h).map, P = d.style.colors.paper;
    const off = await pixels(base), on = await pixels(d), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    expect(paper(on, P, r.x + 4, cy, 6)).toBeGreaterThan(0.9); expect(paper(on, P, r.x + 4, cy, 6)).toBeGreaterThan(paper(off, P, r.x + 4, cy, 6) + 0.3);
    expect(paper(on, P, cx, cy, 20)).toBeCloseTo(paper(off, P, cx, cy, 20), 5);
  });
  test('autour du repère : repère intact, coin au papier', async () => {
    const d = edit(d => { d.style.effects.halftone = true; d.style.halftone = {from: 'marker', size: 1, reach: 15}; }), [w, h] = sizeOf(d, 500), r = geom(d, w, h).map, P = d.style.colors.paper;
    const off = await pixels(base), on = await pixels(d);
    expect(paper(on, P, r.x + r.w - 6, r.y + 6, 8)).toBeGreaterThan(0.9);
    expect(paper(on, P, r.x + r.w / 2, r.y + r.h / 2, 20)).toBeCloseTo(paper(off, P, r.x + r.w / 2, r.y + r.h / 2, 20), 5);
  });
});
