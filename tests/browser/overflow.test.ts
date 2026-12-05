// Débord du cadre (#187, lot 12) : sur l'affiche composée par le chemin de l'export : l'eau continue hors du cadre (pixels teintés juste
// au-delà, sur le fil de l'eau), s'efface plus loin, l'intérieur de la carte est inchangé ; moteur GPU : eau reçue (masque), même tracé ;
// repère qui dépasse : sans découpe. Oracles relatifs.
import {describe, expect, test} from 'vitest';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {geom} from '../../src/render/layout.js';
import {maskToAlpha, overflowExt, shapeDist} from '../../src/render/overflow.js';
import {unproject} from '../../src/core/geo/geo.js';
import {withScene} from '../../src/core/scene.js';
import {compose, referenceDocs, sizeOf, withIllustration} from './support.js';

const base = new Map(referenceDocs()).get('gabarit-souvenir')!;
const edit = (f: (d: PosterDoc) => void): PosterDoc => { const d = JSON.parse(JSON.stringify(base)) as PosterDoc; d.style.texture = 'none'; f(d); return d; };
const data = (cv: HTMLCanvasElement) => cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data;
/** Pixels qui diffèrent dans une bande (x0..x1, y0..y1) */
const differIn = (a: Uint8ClampedArray, b: Uint8ClampedArray, w: number, x0: number, x1: number, y0: number, y1: number) => { let n = 0;
  for (let y = Math.max(0, Math.round(y0)); y < Math.round(y1); y++) for (let x = Math.max(0, Math.round(x0)); x < Math.round(x1); x++) { const i = (y * w + x) * 4; if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++; } return n; };

describe('débord du cadre (moteur Fichier)', () => {
  test('l\'eau continue au-delà du cadre, s\'efface plus loin, l\'intérieur ne change pas', async () => {
    const off = edit(() => {}), on = edit(d => { d.style.overflow = {water: true, reach: 10, marker: false}; }), [w, h] = sizeOf(on);
    const a = data(await compose(off, w, h)), b = data(await compose(on, w, h)), r = geom(on, w, h).places[0]!.rect;
    const d = withScene({doc: on, ui: {}}, () => overflowExt(r)).d;
    const near = differIn(a, b, w, r.x - d * 0.5, r.x - 1, r.y, r.y + r.h) + differIn(a, b, w, r.x + r.w + 1, r.x + r.w + d * 0.5, r.y, r.y + r.h);
    expect(near).toBeGreaterThan(20);
    expect(differIn(a, b, w, r.x + 4, r.x + r.w - 4, r.y + 4, r.y + r.h - 4)).toBe(0);
    expect(differIn(a, b, w, 0, w, r.y + r.h + d + 2, h)).toBe(0);   // au-delà de la portée : rien
  });
});

describe('débord du cadre (moteur GPU)', () => {
  test('masque d\'eau reçu : converti en eau opaque, même tracé', async () => {
    const on = edit(d => { d.style.overflow = {water: true, reach: 10, marker: false}; }), [w, h] = sizeOf(on), r = geom(on, w, h).places[0]!.rect;
    const e = withScene({doc: on, ui: {}}, () => overflowExt(r));
    const land = document.createElement('canvas'); land.width = Math.round(r.w); land.height = Math.round(r.h);
    const m = document.createElement('canvas'); m.width = e.w; m.height = e.h; const x = m.getContext('2d')!;
    x.fillStyle = '#000'; x.fillRect(0, 0, e.w, e.h); x.fillStyle = '#fff'; x.fillRect(0, e.h * 0.45, e.w, e.h * 0.1);   // bande d'eau horizontale
    const a = data(await compose(on, w, h, [land], 'maplibre')), {composeInto} = await import('../../src/render/compose.js');
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    composeInto(cv.getContext('2d')!, {doc: on, W: w, H: h, maps: [land], engine: 'maplibre', osm: null, overflow: [maskToAlpha(m)]});
    const b = data(cv), y0 = e.y + e.h * 0.47, y1 = e.y + e.h * 0.53;
    expect(differIn(a, b, w, r.x - e.d * 0.5, r.x - 1, y0, y1)).toBeGreaterThan(20);
    expect(differIn(a, b, w, r.x - e.d * 0.5, r.x - 1, r.y, r.y + r.h * 0.3)).toBe(0);   // hors de la bande : rien
  });
});

describe('repère qui dépasse', () => {
  test('repère au bord du cadre : coupé par défaut, entier avec le réglage', async () => {
    const [w, h] = sizeOf(base), g = geom(base, w, h).places[0]!, r = g.rect;
    const edge = unproject(r.x + r.w - 2, r.y + r.h / 2, r, g.view);   // repère sur le bord droit du cadre
    const at = (f: (d: PosterDoc) => void) => edit(d => { d.places.marker = {lat: edge.lat, lon: edge.lon}; d.style.markerSize = 250; f(d); });
    const a = data(await compose(at(() => {}), w, h)), b = data(await compose(at(d => { d.style.overflow.marker = true; }), w, h));
    expect(differIn(a, b, w, r.x + r.w + 1, w, r.y, r.y + r.h)).toBeGreaterThan(20);
    expect(differIn(a, b, w, 0, r.x - 1, 0, h)).toBe(0);
  });
});

describe('débord du cadre : affiches carte + illustration et formes (#187, lot 14)', () => {
  test('distance à la forme : cercle, à quelques % près de la distance euclidienne ; 0 dedans', () => {
    const r = {x: 50, y: 40, w: 200, h: 200, shape: 'circle'}, e = {x: 20, y: 10, w: 260, h: 260}, D = shapeDist(r, e), at = (x: number, y: number) => D[(y - e.y) * e.w + (x - e.x)]!;
    expect(at(150, 140)).toBe(0);
    for (const [x, y] of [[52, 42], [30, 140], [150, 15], [270, 260]] as const) {
      const d = Math.hypot(x - 150, y - 140) - 100; expect(Math.abs(at(x, y) - d), `${x},${y}`).toBeLessThan(Math.max(2, d * 0.09));
    }
  });
  test('médaillon : l\'eau sort du cercle sur l\'illustration ; rien dans les coins du carré hors de portée ; l\'intérieur ne change pas', async () => {
    const med = new Map(referenceDocs()).get('carte-illustration-med')!;
    const mk = async (f: (d: PosterDoc) => void) => { const d = JSON.parse(JSON.stringify(med)) as PosterDoc; d.style.texture = 'none'; f(d); return withIllustration(d); };
    const off = await mk(() => {}), on = await mk(d => { d.style.overflow = {water: true, reach: 8, marker: false}; }), [w, h] = sizeOf(on);
    const a = data(await compose(off, w, h)), b = data(await compose(on, w, h)), r = geom(on, w, h).places[0]!.rect;
    expect(r.shape).toBeTruthy();
    const d = withScene({doc: on, ui: {}}, () => overflowExt(r)).d;
    expect(differIn(a, b, w, r.x - d, r.x + r.w + d, r.y - d, r.y + r.h + d)).toBeGreaterThan(20);
    expect(differIn(a, b, w, r.x + r.w * 0.3, r.x + r.w * 0.7, r.y + r.h * 0.3, r.y + r.h * 0.7)).toBe(0);   // dans la forme : la carte
    if (r.shape === 'circle') for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const)   // coins du carré : à 0,41 R du cercle, au-delà de la portée
      expect(differIn(a, b, w, r.x + cx * r.w * 0.93, r.x + r.w * (0.07 + cx * 0.93), r.y + cy * r.h * 0.93, r.y + r.h * (0.07 + cy * 0.93)), `coin ${cx},${cy}`).toBe(0);
  });
});
