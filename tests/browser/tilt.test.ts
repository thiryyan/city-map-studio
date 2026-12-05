// Perspective (#187, lot 13) : à 0° l'affiche est celle d'avant au pixel près ; la ligne du centre du cadre ne bouge pas (moteur Fichier
// et export du moteur GPU) ; la projection est celle de la caméra de MapLibre (carte interactive : pitch natif), comparée point à point
// à map.project sur une carte réelle. Oracles relatifs.
import {describe, expect, test} from 'vitest';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {REF_W} from '../../src/content/config.js';
import {project} from '../../src/core/geo/geo.js';
import {drawVectors} from '../../src/render/vectors.js';
import {compose, osm, referenceDocs, setupFonts, sizeOf} from './support.js';

const base = new Map(referenceDocs()).get('ornements')!;
const tilted = (p: number, b = 0): PosterDoc => { const d = JSON.parse(JSON.stringify(base)) as PosterDoc; d.places.pitch = p; d.places.bearing = b; return d; };
async function poster(d: PosterDoc) { const [w, h] = sizeOf(d), cv = await compose(d, w, h); return cv.getContext('2d')!.getImageData(0, 0, w, h).data; }
const same = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.length === b.length && a.every((x, i) => x === b[i]);
const W = 300, H = 360;
/** Carte seule (moteur Fichier) dans un cadre de W × H px */
async function map(p: number) {
  await setupFonts(); const {useLive} = await import('../../src/core/scene.js'); const d = tilted(p); useLive(d, {});
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', {willReadFrequently: true})!;
  c.fillStyle = d.style.colors.land; c.fillRect(0, 0, W, H);
  drawVectors(c, {x: 0, y: 0, w: W, h: H}, osm, d.places);
  return {px: c.getImageData(0, 0, W, H).data, land: d.style.colors.land};
}
const near = (px: Uint8ClampedArray, i: number, hex: string, t = 0) => [1, 3, 5].every((k, c) => Math.abs(px[i + c]! - parseInt(hex.slice(k, k + 2), 16)) <= t);
/** Accord terre / pas terre de deux cartes sur la ligne y (décalée de oy dans la seconde) */
const rowAgree = (a: Uint8ClampedArray, b: Uint8ClampedArray, land: string, w: number, y: number, t = 0, oy = 0) => { let g = 0;
  for (let x = 2; x < w - 2; x++) { const i = (y * w + x) * 4, j = ((y + oy) * w + x) * 4; if (near(a, i, land, t) === near(b, j, land, t)) g++; } return g / (w - 4); };

describe('perspective (moteur Fichier)', () => {
  test('0° explicite : affiche identique au pixel près', async () => {
    expect(same(await poster(base), await poster(tilted(0)))).toBe(true);
  });
  test('35° : la carte change ; la ligne du centre reste celle de la carte à plat', async () => {
    const a = await map(0), b = await map(35);
    expect(same(a.px, b.px)).toBe(false);
    const mid = H / 2, at = rowAgree(a.px, b.px, a.land, W, mid);
    expect(at).toBeGreaterThan(0.9);
    expect(rowAgree(a.px, b.px, a.land, W, 20)).toBeLessThan(at);   // en haut : la carte s'éloigne
  });
});

describe('perspective (moteur GPU, tuiles figées)', () => {
  test('caméra de MapLibre : project rejoint map.project (pitch natif de la carte interactive), orientation comprise', async () => {
    const {setupGpu} = await import('./gpu-support.js'), {mlQuery} = await import('../../src/map/engines.js');
    await setupGpu();
    for (const [p, b] of [[30, 0], [45, 40]] as const) {
      const v = tilted(p, b).places, h = 700, pts: [number, number][] = [[v.center.lon + 0.004, v.center.lat + 0.003], [v.center.lon - 0.006, v.center.lat - 0.002], [v.center.lon + 0.001, v.center.lat - 0.005]];
      const got = await mlQuery({...v, pitch: 0, bearing: 0}, m => { m.jumpTo({center: [v.center.lon, v.center.lat], zoom: v.zoom, pitch: p, bearing: b}); return pts.map(q => m.project(q) as {x: number; y: number}); }, REF_W, h);
      expect(got).toBeTruthy();
      got!.forEach((g, i) => { const o = project(pts[i]![1], pts[i]![0], {x: 0, y: 0, w: REF_W, h}, v);
        expect(Math.abs(o.x - g.x), `x ${p}° ${b}°`).toBeLessThan(0.5); expect(Math.abs(o.y - g.y), `y ${p}° ${b}°`).toBeLessThan(0.5); });
    }
  }, 60_000);
  test('export : la ligne du centre reste celle de la carte à plat ; le haut change', async () => {
    const {setupGpu} = await import('./gpu-support.js'), {lendDoc} = await import('../../src/core/doc/store.js'), {renderMaplibreOffscreen} = await import('../../src/map/engines.js');
    await setupGpu();
    const gpu = async (p: number) => { const d = tilted(p), r = lendDoc(d); try { const {canvas} = await renderMaplibreOffscreen(W, H, d.places); return canvas.getContext('2d')!.getImageData(0, 0, W, H).data; } finally { r(); } };
    const a = await gpu(0), b = await gpu(35), land = base.style.colors.land, at = rowAgree(a, b, land, W, H / 2, 12);
    expect(at).toBeGreaterThan(0.85);
    expect(rowAgree(a, b, land, W, 20, 12)).toBeLessThan(at);
  }, 60_000);
});
