// Autour du repère (#187, lots 18 à 20) : loupe (médaillon dans le cadre, au coin le plus éloigné, agrandissement juste), couleur en dégradé
// (teinte du repère au plus près, gris neutre au loin, sans toucher la luminance au loin), halo en forme (cœur, tracé au doigt ; courbe d'opacité
// du dégradé radial d'origine). Tout est coupé par défaut, sans migration.
import {describe, expect, test} from 'vitest';
import {PosterDocSchema, defaultDoc} from '../../src/core/doc/schema.js';
import {parseLenient} from '../../src/core/doc/lenient.js';
import {useLive} from '../../src/core/scene.js';
import {project, worldSize} from '../../src/core/geo/geo.js';
import {loupeGeom, loupeSide} from '../../src/render/loupe.js';
import {FADE_IN, FADE_OUT, markerFade, tintOf} from '../../src/render/marker-fade.js';
import {HALO_GROW, haloAlpha, haloShape} from '../../src/render/poster-ornaments.js';

const at = {lat: 48.8566, lon: 2.3522}, r = {x: 10, y: 20, w: 800, h: 1000};
const view = (o = {}) => ({center: at, marker: at, zoom: 15, bearing: 0, pitch: 0, ...o});
const P = (o: object) => parseLenient(PosterDocSchema, o, () => {});

describe('valeurs par défaut', () => {
  test('loupe, dégradé, forme du halo et calques personnels : coupés ou vides ; hors bornes : valeur par défaut', () => {
    const d = P({});
    expect(d.style.loupe).toEqual({on: false, zoom: 3, size: 32, pos: 'auto', free: null});
    expect(d.style.effects.gradient).toBe(false); expect(d.style.halo).toEqual({shape: 'circle'});
    expect([d.places.haloPts, d.places.zones, d.places.notes]).toEqual([[], [], []]);
    expect(P({style: {loupe: {zoom: 40, pos: 'milieu'}}}).style.loupe).toMatchObject({zoom: 3, pos: 'auto'});
    expect(P({places: {haloPts: [[48, 2], [48.1, 2]]}}).places.haloPts).toEqual([]);   // deux points ne font pas un contour
  });
});

describe('loupe', () => {
  test('médaillon entier dans le cadre, au coin le plus éloigné du repère (automatique), ou au coin demandé', () => {
    const o = {zoom: 3, size: 32, pos: 'auto' as const};
    const g = loupeGeom(r, view(), o), m = project(at.lat, at.lon, r, view());
    expect(g.R).toBeCloseTo(Math.min(r.w, r.h) * 0.16);
    for (const v of [view(), view({center: {lat: at.lat + 0.004, lon: at.lon + 0.006}})]) {
      const q = loupeGeom(r, v, o);
      expect(q.x - q.R).toBeGreaterThanOrEqual(r.x); expect(q.x + q.R).toBeLessThanOrEqual(r.x + r.w);
      expect(q.y - q.R).toBeGreaterThanOrEqual(r.y); expect(q.y + q.R).toBeLessThanOrEqual(r.y + r.h);
    }
    const shifted = view({center: {lat: at.lat - 0.004, lon: at.lon - 0.006}});   // repère en haut à droite : médaillon en bas à gauche
    const s = loupeGeom(r, shifted, o), ms = project(at.lat, at.lon, r, shifted);
    expect(ms.x).toBeGreaterThan(r.x + r.w / 2); expect(s.x).toBeLessThan(r.x + r.w / 2); expect(s.y).toBeGreaterThan(r.y + r.h / 2);
    expect(loupeGeom(r, view(), {...o, pos: 'top-right'})).toMatchObject({mx: m.x, my: m.y});
    const tr = loupeGeom(r, view(), {...o, pos: 'top-right'}); expect(tr.x).toBeGreaterThan(r.x + r.w / 2); expect(tr.y).toBeLessThan(r.y + r.h / 2);
  });
  test('dans une forme (cercle), le médaillon reste dans le disque', () => {
    const c = {...r, h: 800, shape: 'circle', circle: true}, g = loupeGeom(c, view(), {zoom: 2, size: 40, pos: 'bottom-left'});
    expect(Math.hypot(g.x - (c.x + c.w / 2), g.y - (c.y + c.h / 2)) + g.R).toBeLessThanOrEqual(c.w / 2);
  });
  test('agrandissement juste : un mètre dans le médaillon vaut « zoom » mètres de la carte ; vue centrée sur le repère, à plat', () => {
    for (const k of [1.5, 3, 6]) {
      const v = view({bearing: 30, pitch: 20}), g = loupeGeom(r, v, {zoom: k, size: 30, pos: 'auto'}), side = loupeSide(g);
      expect(worldSize(side, g.view.zoom) / (k * worldSize(r.w, v.zoom))).toBeCloseTo(1, 9);   // échelle du monde, en px de l'affiche
      expect(g.view).toMatchObject({center: at, marker: at, bearing: 30, pitch: 0});
      expect(g.r).toBeCloseTo(g.R / k);   // le petit cercle : la zone agrandie
    }
  });
});

describe('couleur en dégradé', () => {
  const img = (w: number, v: number[]) => { const d = new Uint8ClampedArray(w * w * 4); for (let i = 0; i < w * w; i++) { d.set(v, i * 4); d[i * 4 + 3] = 255; } return {width: w, height: w, data: d, colorSpace: 'srgb'} as ImageData; };
  const px = (m: ImageData, x: number, y: number) => { const i = (y * m.width + x) * 4; return [m.data[i]!, m.data[i + 1]!, m.data[i + 2]!]; };
  test('teinte : les foncés vers le repère assombri, les clairs vers le repère éclairci, le milieu au repère', () => {
    const m: [number, number, number] = [200, 40, 60];
    expect(tintOf(0.5, m).map(Math.round)).toEqual(m);
    expect(tintOf(0.1, m)[0]).toBeLessThan(m[0]); expect(tintOf(0.95, m)[1]).toBeGreaterThan(m[1]);
  });
  test('au repère : la teinte du repère domine ; au loin : gris neutre de même luminance', () => {
    const m = img(200, [120, 160, 200]); markerFade(m, 0, 0, 40, '#C02040');
    const near = px(m, 2, 2), far = px(m, 199, 199);
    expect(near[0]).toBeGreaterThan(near[2]);   // rouge du repère, plus que le bleu d'origine
    expect(far[0]).toBe(far[1]); expect(far[1]).toBe(far[2]);
    expect(far[0]).toBeCloseTo(0.2126 * 120 + 0.7152 * 160 + 0.0722 * 200, -1);
    expect(FADE_OUT).toBeGreaterThan(FADE_IN);
  });
});

describe('halo en forme', () => {
  test('opacité : celle du dégradé radial (0 sur la forme, 0,6 à 45 %, 0,95 au plus), croissante', () => {
    expect([haloAlpha(0), haloAlpha(0.45), haloAlpha(1)].map(v => +v.toFixed(3))).toEqual([0, 0.6, 0.95]);
    for (let t = 0; t < 1; t += 0.05) expect(haloAlpha(t + 0.05)).toBeGreaterThanOrEqual(haloAlpha(t));
    expect(HALO_GROW).toBeGreaterThan(1);
  });
  test('cercle : aucune forme (dégradé radial d\'origine) ; cœur : autour du repère ; tracé : le contour, ou le cercle sans contour', () => {
    const d = defaultDoc(); useLive(d, {});
    expect(haloShape(r, view(), 100)).toBeNull();
    d.style.halo.shape = 'heart'; const h = haloShape(r, view(), 100)!, m = project(at.lat, at.lon, r, view());
    const xs = h.pts.map(p => p.x), ys = h.pts.map(p => p.y);
    expect(Math.min(...xs)).toBeLessThan(m.x); expect(Math.max(...xs)).toBeGreaterThan(m.x); expect(Math.min(...ys)).toBeLessThan(m.y); expect(Math.max(...ys)).toBeGreaterThan(m.y);
    expect(Math.max(...xs) - m.x).toBeCloseTo(m.x - Math.min(...xs), 0);   // symétrique
    d.style.halo.shape = 'drawn'; expect(haloShape(r, view(), 100)).toBeNull();
    d.places.haloPts = [[at.lat + 0.002, at.lon], [at.lat, at.lon + 0.003], [at.lat - 0.002, at.lon], [at.lat, at.lon - 0.003]];
    const t = haloShape(r, view(), 100)!; expect(t.pts).toHaveLength(4); expect(t.c.x).toBeCloseTo(m.x, 0); expect(t.c.y).toBeCloseTo(m.y, 0);
  });
});
