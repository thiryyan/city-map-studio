// Noms sur la carte (#187, lot 11) : sur l'affiche composée par le chemin de l'export, avec la ville de test nommée : noms écrits dans
// la carte seulement (bas de l'affiche intact), plus de noms avec les rues ; taille ; repère dégagé ; noms coupés : affiche inchangée.
// Moteur GPU : noms reçus des tuiles, même tracé. Tirage néon : détourage au fond de nuit. Oracles relatifs.
import {describe, expect, test} from 'vitest';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {composeInto} from '../../src/render/compose.js';
import {geom} from '../../src/render/layout.js';
import {parseOsm} from '../../src/map/engines.js';
import {loadFonts} from '../../src/render/fonts.js';
import {useLive} from '../../src/core/scene.js';
import osmJson from '../fixtures/osm.json';
import {nameOsm} from '../fixtures/named-osm.js';
import type {MapLabel} from '../../src/render/map-labels.js';
import {referenceDocs, setupFonts, sizeOf} from './support.js';

const named = parseOsm(JSON.parse(nameOsm(JSON.stringify(osmJson))));
const base = new Map(referenceDocs()).get('gabarit-souvenir')!;
const edit = (f: (d: PosterDoc) => void): PosterDoc => { const d = JSON.parse(JSON.stringify(base)) as PosterDoc; d.style.texture = 'none'; f(d); return d; };
async function draw(d: PosterDoc, o: {engine?: 'file' | 'maplibre'; labels?: MapLabel[][]; maps?: CanvasImageSource[]} = {}) {
  await setupFonts(); useLive(d, {}); await loadFonts();
  const [w, h] = sizeOf(d), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  composeInto(cv.getContext('2d', {willReadFrequently: true})!, {doc: d, W: w, H: h, maps: o.maps || [], osm: named, engine: o.engine || 'file', labels: o.labels});
  return cv;
}
const px = (cv: HTMLCanvasElement) => cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data;
const differ = (a: Uint8ClampedArray, b: Uint8ClampedArray, y0 = 0, w = 1) => { let n = 0; for (let i = y0 * w * 4; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++; return n; };

describe('noms sur la carte (moteur Fichier)', () => {
  test('noms écrits dans la carte, bas de l\'affiche intact ; les rues en ajoutent ; plus grands, plus d\'encre', async () => {
    const off = px(await draw(edit(() => {}))), q = await draw(edit(d => { d.style.mapLabels = {quarters: true, water: true, streets: false, size: 1}; }));
    const all = px(await draw(edit(d => { d.style.mapLabels = {quarters: true, water: true, streets: true, size: 1}; })));
    const big = px(await draw(edit(d => { d.style.mapLabels = {quarters: true, water: true, streets: false, size: 1.8}; })));
    const r = geom(base, q.width, q.height).places[0]!.rect, foot = Math.ceil(r.y + r.h + 4);
    expect(differ(off, px(q))).toBeGreaterThan(100);
    expect(differ(off, px(q), foot, q.width)).toBe(0);
    expect(differ(off, all)).toBeGreaterThan(differ(off, px(q)));
    expect(differ(off, big)).toBeGreaterThan(differ(off, px(q)));
  });
  test('noms coupés : réglage de taille sans effet, affiche identique', async () => {
    const a = px(await draw(edit(() => {}))), b = px(await draw(edit(d => { d.style.mapLabels.size = 2; })));
    expect(differ(a, b)).toBe(0);
  });
  test('le repère reste dégagé : un nom posé dessus n\'est pas écrit', async () => {
    const d = edit(x => { x.style.mapLabels.quarters = true; }), m = d.places.marker;
    const only = (labels: MapLabel[]) => ({...named, labels});
    const [w, h] = sizeOf(d); await setupFonts(); useLive(d, {}); await loadFonts();
    const run = (labels: MapLabel[]) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; composeInto(cv.getContext('2d')!, {doc: d, W: w, H: h, maps: [], osm: only(labels), engine: 'file'}); return px(cv); };
    const none = run([]), onMarker = run([{k: 'place', name: 'Ici', pts: [[m.lon, m.lat]], rank: 0}]);
    expect(differ(none, onMarker)).toBe(0);
  });
});

describe('noms sur la carte (moteur GPU)', () => {
  test('noms reçus des tuiles : même tracé que le moteur Fichier', async () => {
    const d = edit(x => { x.style.mapLabels = {quarters: true, water: true, streets: true, size: 1}; }), [w, h] = sizeOf(d), r = geom(d, w, h).places[0]!.rect;
    const land = document.createElement('canvas'); land.width = Math.round(r.w); land.height = Math.round(r.h); const lx = land.getContext('2d')!; lx.fillStyle = d.style.colors.land; lx.fillRect(0, 0, land.width, land.height);
    const without = px(await draw(d, {engine: 'maplibre', maps: [land], labels: []})), withL = px(await draw(d, {engine: 'maplibre', maps: [land], labels: [named.labels!]}));
    expect(differ(without, withL)).toBeGreaterThan(100);
  });
});

describe('noms et tirage', () => {
  test('néon : le détourage des noms prend le fond de nuit (aucun pixel à la couleur de la terre dans la carte)', async () => {
    const d = edit(x => { x.style.print = 'neon'; x.style.mapLabels = {quarters: true, water: true, streets: true, size: 1.4}; }), cv = await draw(d);
    const r = geom(d, cv.width, cv.height).places[0]!.rect, land = [1, 3, 5].map(i => parseInt(d.style.colors.land.slice(i, i + 2), 16));
    const p = cv.getContext('2d')!.getImageData(Math.ceil(r.x + 4), Math.ceil(r.y + 4), Math.floor(r.w - 8), Math.floor(r.h - 8)).data; let n = 0;
    for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i]! - land[0]!) + Math.abs(p[i + 1]! - land[1]!) + Math.abs(p[i + 2]! - land[2]!) < 12) n++;
    expect(n).toBe(0);
  });
});

describe('noms sur la carte (tuiles réelles)', () => {
  // les tuiles figées (scripts/make-gpu-tiles.mjs) n'ont pas de couches de noms : chemin de lecture seulement (carte hors écran, requête)
  test('tuiles figées : lecture des noms pour l\'export par une carte hors écran ; rien sans réglage', async () => {
    const {setupGpu} = await import('./gpu-support.js'), {mlLabels} = await import('../../src/map/engines.js'), {lendDoc} = await import('../../src/core/doc/store.js');
    await setupGpu();
    const on = edit(x => { x.style.mapLabels = {quarters: true, water: true, streets: true, size: 1}; });
    const run = async (d: PosterDoc) => { useLive(d, {}); const r = lendDoc(d); try { return await mlLabels(d.places, 800, 800); } finally { r(); } };
    expect(await run(base)).toBeNull();
    expect(await run(on)).toEqual([]);
  }, 60_000);
});
