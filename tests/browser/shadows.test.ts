// Ombres portées des bâtiments (#187, lot 5), sur deux bâtiments synthétiques (5 m et 40 m) : sans l'effet, aucune ombre ; avec, l'ombre
// tombe du côté réglé et s'allonge avec la hauteur ; style GPU : une couche par tranche et par pas, sous les bâtiments, décalage exact
// à tout zoom. Oracles relatifs, sans image de référence.
import {describe, expect, test} from 'vitest';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {lendDoc} from '../../src/core/doc/store.js';
import {buildStyle, parseOsm} from '../../src/map/engines.js';
import {drawVectors} from '../../src/render/vectors.js';
import {metersToPx, SHADOW_BUCKETS, SHADOW_SHADE, SHADOW_STEPS} from '../../src/render/shadows.js';
import {shade} from '../../src/core/color.js';
import {withScene} from '../../src/core/scene.js';
import {referenceDocs} from './support.js';

const base = new Map(referenceDocs()).get('gabarit-souvenir')!;
const edit = (f: (d: PosterDoc) => void): PosterDoc => { const d = JSON.parse(JSON.stringify(base)) as PosterDoc; d.style.layerTone.buildings = 1; f(d); return d; };
const {lat: LA, lon: LO} = base.places.center, W = 800, H = 600, Z = 17;
const sq = (y: number, x: number, s: number) => [[y, x], [y, x + s], [y + s, x + s], [y + s, x], [y, x]].map(([a, b]) => ({lat: LA + a!, lon: LO + b!}));
const bld = (id: number, h: string, y: number, x: number) => ({type: 'way', id, tags: {building: 'yes', height: h}, geometry: sq(y, x, 0.0002)});

function draw(d: PosterDoc, els: object[]) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d')!;
  ctx.fillStyle = d.style.colors.land; ctx.fillRect(0, 0, W, H);
  withScene({doc: d, ui: {}}, () => drawVectors(ctx, {x: 0, y: 0, w: W, h: H}, parseOsm({elements: JSON.parse(JSON.stringify(els))}), {...d.places, zoom: Z, bearing: 0}));
  return ctx.getImageData(0, 0, W, H).data;
}
/** Pixels à la teinte de l'ombre : nombre et barycentre */
function shadowPx(d: PosterDoc, px: Uint8ClampedArray) {
  const hex = shade(d.style.colors.land, SHADOW_SHADE), [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  let n = 0, sx = 0, sy = 0;
  for (let i = 0; i < px.length; i += 4) if (Math.abs(px[i]! - r!) + Math.abs(px[i + 1]! - g!) + Math.abs(px[i + 2]! - b!) <= 3) { n++; sx += (i / 4) % W; sy += Math.floor(i / 4 / W); }
  return {n, x: sx / n, y: sy / n};
}

describe('ombres portées (moteur Fichier)', () => {
  const one = [bld(1, '40', -0.0001, -0.0001)];
  test('sans l\'effet : aucune ombre', () => {
    const d = edit(() => {}); expect(shadowPx(d, draw(d, one)).n).toBe(0);
  });
  test('l\'ombre tombe du côté réglé : sud-est par défaut, nord-ouest à 315°', () => {
    const se = edit(d => { d.style.effects.shadows = true; }), nw = edit(d => { d.style.effects.shadows = true; d.style.shadow.dir = 315; });
    const a = shadowPx(se, draw(se, one)), b = shadowPx(nw, draw(nw, one));
    expect(a.n).toBeGreaterThan(200); expect(a.x).toBeGreaterThan(W / 2); expect(a.y).toBeGreaterThan(H / 2);
    expect(b.x).toBeLessThan(W / 2); expect(b.y).toBeLessThan(H / 2);
  });
  test('plus haut ou plus long : plus d\'ombre', () => {
    const d = edit(d => { d.style.effects.shadows = true; }), long = edit(d => { d.style.effects.shadows = true; d.style.shadow.length = 2; });
    const low = shadowPx(d, draw(d, [bld(1, '5', -0.0001, -0.0001)])).n, high = shadowPx(d, draw(d, one)).n;
    expect(high).toBeGreaterThan(low * 3); expect(shadowPx(long, draw(long, one)).n).toBeGreaterThan(high * 1.5);
  });
});

describe('ombres portées (style GPU)', () => {
  const layers = (d: PosterDoc) => { const r = lendDoc(d); try { return withScene({doc: d, ui: {}}, () => (buildStyle(1, 1, 1, d.places) as {layers: {id: string; paint: Record<string, unknown>}[]}).layers); } finally { r(); } };
  test('sans l\'effet : aucune couche d\'ombre', () => expect(layers(base).some(l => l.id.startsWith('shadow-'))).toBe(false));
  test('une couche par tranche et par pas, sous les bâtiments ; décalage = hauteur en pixels de la carte, à tout zoom', () => {
    const d = edit(d => { d.style.effects.shadows = true; d.style.shadow = {dir: 90, length: 1.5}; }), L = layers(d), ids = L.map(l => l.id);
    const sh = ids.filter(i => i.startsWith('shadow-')); expect(sh.length).toBe(SHADOW_BUCKETS.length * SHADOW_STEPS);
    expect(Math.max(...sh.map(i => ids.indexOf(i)))).toBeLessThan(ids.indexOf('building'));
    const last = L.find(l => l.id === `shadow-2-${SHADOW_STEPS}`)!.paint['fill-translate'] as [string, unknown, unknown, number, [string, number[]], number, [string, number[]]];
    const z = 15.3, v0 = last[4][1], v24 = last[6][1], at = v0.map((x, i) => x + (v24[i]! - x) * (2 ** z - 1) / (2 ** 24 - 1));
    expect(at[0]).toBeCloseTo(metersToPx(SHADOW_BUCKETS[2]![2] * 1.5, 512 * 2 ** z, d.places.center.lat), 6); expect(Math.abs(at[1]!)).toBeLessThan(1e-6);
  });
  test('rendu réel sur tuiles figées : le style est accepté et les ombres foncent la carte', async () => {
    const {setupGpu} = await import('./gpu-support.js'), {renderMaplibreOffscreen} = await import('../../src/map/engines.js'), {useLive} = await import('../../src/core/scene.js');
    await setupGpu(); const N = 400;
    const render = async (d: PosterDoc) => { useLive(d, {}); const r = lendDoc(d); try { const {canvas} = await renderMaplibreOffscreen(N, N, d.places); return canvas.getContext('2d')!.getImageData(0, 0, N, N).data; } finally { r(); } };
    const off = edit(() => {}), on = edit(d => { d.style.effects.shadows = true; d.style.shadow.length = 3; });
    const a = await render(off), b = await render(on), hex = shade(on.style.colors.land, SHADOW_SHADE), [r, g, bl] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const n = (px: Uint8ClampedArray) => { let k = 0; for (let i = 0; i < px.length; i += 4) if (Math.abs(px[i]! - r!) + Math.abs(px[i + 1]! - g!) + Math.abs(px[i + 2]! - bl!) <= 4) k++; return k; };
    expect(n(b)).toBeGreaterThan(n(a) + 1000);
  }, 60_000);
});
