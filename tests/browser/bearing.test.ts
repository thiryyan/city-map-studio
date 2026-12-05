// Orientation de la carte (#187), moteur Fichier : à 0° le tracé est celui d'avant au pixel près ; à 180° la carte est l'image retournée
// de la carte nord en haut ; une affiche tournée garde ses textes et son repère, seule la carte change. Oracles relatifs (sans image de référence).
import {describe, expect, test} from 'vitest';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {drawVectors} from '../../src/render/vectors.js';
import {compose, osm, referenceDocs, setupFonts, sizeOf} from './support.js';

const base = new Map(referenceDocs()).get('ornements')!;
const turned = (b: number): PosterDoc => { const d = JSON.parse(JSON.stringify(base)) as PosterDoc; d.places.bearing = b; return d; };
async function poster(d: PosterDoc) { const [w, h] = sizeOf(d), cv = await compose(d, w, h); return cv.getContext('2d')!.getImageData(0, 0, w, h).data; }
const same = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.length === b.length && a.every((x, i) => x === b[i]);
/** Carte seule (moteur Fichier) dans un cadre carré de N px */
async function map(b: number, N = 300) {
  await setupFonts(); const {useLive} = await import('../../src/core/scene.js'); const d = turned(b); useLive(d, {});
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d', {willReadFrequently: true})!;
  c.fillStyle = d.style.colors.land; c.fillRect(0, 0, N, N);
  drawVectors(c, {x: 0, y: 0, w: N, h: N}, osm, d.places);
  return {px: c.getImageData(0, 0, N, N).data, land: d.style.colors.land};
}
const isLand = (px: Uint8ClampedArray, i: number, hex: string) => px[i] === parseInt(hex.slice(1, 3), 16) && px[i + 1] === parseInt(hex.slice(3, 5), 16) && px[i + 2] === parseInt(hex.slice(5, 7), 16);

describe('orientation de la carte (moteur Fichier)', () => {
  test('0° explicite : affiche identique au pixel près', async () => {
    expect(same(await poster(base), await poster(turned(0)))).toBe(true);
  });
  test('180° : la carte est la carte nord en haut retournée (terre nue au même endroit, à l\'antialiasing près)', async () => {
    const N = 300, a = await map(0, N), b = await map(180, N);
    let agree = 0, n = 0;
    for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) {
      const i = (y * N + x) * 4, j = ((N - 1 - y) * N + (N - 1 - x)) * 4; n++;
      if (isLand(a.px, i, a.land) === isLand(b.px, j, b.land)) agree++;
    }
    expect(agree / n).toBeGreaterThan(0.97);
  });
  test('45° : la carte change, le cadre reste plein (aucun coin vide hors des données)', async () => {
    const N = 300, a = await map(0, N), b = await map(45, N);
    expect(same(a.px, b.px)).toBe(false);
    const landShare = (px: Uint8ClampedArray, land: string) => { let k = 0; for (let i = 0; i < px.length; i += 4) if (isLand(px, i, land)) k++; return k / (px.length / 4); };
    expect(Math.abs(landShare(b.px, b.land) - landShare(a.px, a.land))).toBeLessThan(0.15);   // même densité de tracé : les coins sont tracés
  });
});

describe('orientation de la carte (moteur GPU, tuiles figées)', () => {
  /** Carte GPU seule, rendue comme à l'export (renderMaplibreOffscreen), dans un cadre carré de N px */
  async function gpuMap(b: number, N = 400) {
    const {setupGpu} = await import('./gpu-support.js'), {lendDoc} = await import('../../src/core/doc/store.js'), {renderMaplibreOffscreen} = await import('../../src/map/engines.js');
    await setupGpu(); const d = turned(b), restore = lendDoc(d);
    try { const {canvas} = await renderMaplibreOffscreen(N, N, d.places); return {px: canvas.getContext('2d')!.getImageData(0, 0, N, N).data, land: d.style.colors.land}; }
    finally { restore(); }
  }
  test('180° : la carte GPU est la carte nord en haut retournée, sans décalage ; 45° : coins remplis', async () => {
    const N = 400, a = await gpuMap(0, N), b = await gpuMap(180, N), q = await gpuMap(45, N);
    const near = (px: Uint8ClampedArray, i: number, hex: string) => [1, 3, 5].every((k, c) => Math.abs(px[i + c]! - parseInt(hex.slice(k, k + 2), 16)) <= 12);
    /** Accord terre / pas terre entre la carte et la carte à 180° retournée, décalée de (ox, oy) px */
    const agreeAt = (ox: number, oy: number) => { let g = 0, m = 0;
      for (let y = 4; y < N - 4; y++) for (let x = 4; x < N - 4; x++) { const i = (y * N + x) * 4, j = ((N - 1 - y + oy) * N + (N - 1 - x + ox)) * 4; m++; if (near(a.px, i, a.land) === near(b.px, j, b.land)) g++; }
      return g / m; };
    const best = agreeAt(0, 0);
    expect(best).toBeGreaterThan(0.9);   // rendu WebGL : lissage des bords différent d'un sens à l'autre
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 2]]) expect(agreeAt(ox, oy), `décalage ${ox},${oy}`).toBeLessThan(best);   // aucun décalage d'un pixel
    for (const [x, y] of [[1, 1], [N - 2, 1], [1, N - 2], [N - 2, N - 2]]) expect(q.px[(y * N + x) * 4 + 3], `coin ${x},${y}`).toBe(255);   // opaque : aucun coin vide
  }, 90000);
});
