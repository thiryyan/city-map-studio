// Ondes de distance (#187, lot 17) : des cercles à la couleur du repère autour du repère, dans la carte seulement ; plus d'ondes, plus
// de trait ; les distances écrites ajoutent du texte. Oracles relatifs (rendu avec / sans).
import {describe, expect, test} from 'vitest';
import {PosterDocSchema, type PosterDoc} from '../../src/core/doc/schema.js';
import {parseLenient} from '../../src/core/doc/lenient.js';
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
  test('options : chaque mode d\'espacement, de place des distances et de style change le rendu, dans la carte seulement', async () => {
    const off = await px(edit(() => {})), mk = (o: Partial<PosterDoc['style']['rings']>) => edit(d => { Object.assign(d.style.rings, {on: true, labels: false, count: 3}, o); });
    const r = withScene({doc: mk({}), ui: {}}, () => geom(mk({}), off.w, off.h)).places[0]!.rect;
    const ink = async (o: Partial<PosterDoc['style']['rings']>) => { const p = (await px(mk(o))).p, d = delta(off.p, p, off.w, off.h, r); expect(d.out).toBe(0); return {p, ...d}; };
    const auto = await ink({}), fixed = await ink({mode: 'fixed', step: 100}), growing = await ink({mode: 'growing', start: 250, count: 4}), walk = await ink({mode: 'walk', walk: 5}), custom = await ink({mode: 'custom', dists: [300, 800]});
    const same = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.length === b.length && a.every((x, i) => x === b[i]);
    for (const m of [fixed, growing, walk, custom]) { expect(m.inside).toBeGreaterThan(100); expect(same(m.p, auto.p), 'mode').toBe(false); }
    expect(custom.inside).toBeLessThan(auto.inside);   // deux ondes de moins : moins de trait
    // style : épaisseur, profil, remplissage, onde mise en valeur
    const thick = await ink({width: 4}), flat = await ink({fade: 'flat'}), tint = await ink({fill: 'tint'}), alt = await ink({fill: 'alt'}), accent = await ink({accent: 2});
    expect(thick.inside).toBeGreaterThan(auto.inside); expect(same(flat.p, auto.p), 'flat').toBe(false); expect(tint.inside).toBeGreaterThan(auto.inside * 3); expect(alt.inside).toBeGreaterThan(auto.inside * 2);
    expect(same(accent.p, auto.p), 'accent').toBe(false);
    // couleur : thème (eau), teinte personnalisée ; même quantité de trait, autres pixels
    const water = await ink({color: 'water'}), custom2 = await ink({color: 'custom', ink: '#00aa44'});
    expect(same(water.p, auto.p), 'water').toBe(false); expect(same(custom2.p, auto.p), 'custom').toBe(false); expect(same(custom2.p, water.p), 'custom/water').toBe(false);
    // étiquettes : haut, arc, angle libre donnent trois rendus différents
    const top = await ink({labels: true, lblPos: 'top'}), arc = await ink({labels: true, lblPos: 'arc'}), ang = await ink({labels: true, lblPos: 'angle', lblAngle: 120});
    expect(top.inside).toBeGreaterThan(auto.inside); expect(same(top.p, arc.p), 'top/arc').toBe(false); expect(same(top.p, ang.p), 'top/ang').toBe(false); expect(same(arc.p, ang.p), 'arc/ang').toBe(false);
  });
  test('affiche existante : sans les nouveaux champs, le rendu est celui du mode automatique', async () => {
    const mk = (strip: boolean) => edit(d => { Object.assign(d.style.rings, {on: true, count: 3}); if (strip) d.style.rings = parseLenient(PosterDocSchema, {style: {rings: {on: true, count: 3, labels: true, dash: false}}}, () => {}).style.rings; });
    const a = await px(mk(false)), b = await px(mk(true));
    expect(a.p.every((x, i) => x === b.p[i])).toBe(true);
  });
});
