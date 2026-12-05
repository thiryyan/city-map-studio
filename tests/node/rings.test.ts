// Ondes de distance (#187, lot 17) : coupées par défaut ; pas rond, dernière onde dans le cadre ; distances lisibles ; cercles
// géographiques projetés (ronds à plat, à distance juste du repère, aplatis en perspective).
import {describe, expect, test} from 'vitest';
import {PosterDocSchema} from '../../src/core/doc/schema.js';
import {parseLenient} from '../../src/core/doc/lenient.js';
import {project} from '../../src/core/geo/geo.js';
import {NICE_M, metersPerPx} from '../../src/render/poster-ornaments.js';
import {RINGS_REACH, ringLabel, ringPath, ringStep} from '../../src/render/rings.js';

const r = {x: 0, y: 0, w: 800, h: 1000}, at = {lat: 48.8566, lon: 2.3522};
const view = (zoom: number, o = {}) => ({center: at, marker: at, zoom, bearing: 0, pitch: 0, ...o});
describe('ondes de distance', () => {
  test('coupées par défaut : 3 ondes, distances écrites, trait plein ; nombre hors bornes : valeur par défaut', () => {
    const d = parseLenient(PosterDocSchema, {}, () => {});
    expect(d.style.rings).toEqual({on: false, count: 3, labels: true, dash: false});
    expect(parseLenient(PosterDocSchema, {style: {rings: {count: 40}}}, () => {}).style.rings.count).toBe(3);
  });
  test('pas : un nombre rond, le plus grand dont les ondes tiennent dans le cadre', () => {
    for (const z of [11, 13, 14, 15, 17]) for (const n of [1, 3, 6]) {
      const v = view(z), s = ringStep(r, v, n), max = Math.min(r.w, r.h) / 2 * RINGS_REACH * metersPerPx(v, r.w);
      expect(NICE_M).toContain(s);
      if (s > NICE_M[0]) expect(s * n).toBeLessThanOrEqual(max);
      const next = NICE_M[NICE_M.indexOf(s) + 1]; if (next) expect(next * n).toBeGreaterThan(max);
    }
    expect(ringStep(r, view(15), 3)).toBeLessThan(ringStep(r, view(13), 3));   // zoomer resserre les ondes
  });
  test('distances : mètres, puis kilomètres à la française', () => {
    expect([250, 500, 1000, 2500, 10000].map(ringLabel)).toEqual(['250 m', '500 m', '1 km', '2,5 km', '10 km']);
  });
  test('cercle géographique : rond à plat, rayon juste ; ellipse aplatie en perspective', () => {
    const v = view(14), c = project(at.lat, at.lon, r, v), px = 1000 / metersPerPx(v, r.w);
    const d = ringPath(at.lat, at.lon, 1000, r, v).map(p => Math.hypot(p.x - c.x, p.y - c.y));
    for (const x of d) expect(Math.abs(x - px) / px).toBeLessThan(0.01);
    const t = view(14, {pitch: 40}), q = ringPath(at.lat, at.lon, 1000, r, t), ys = q.map(p => p.y), xs = q.map(p => p.x);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(0.9 * (Math.max(...xs) - Math.min(...xs)));
  });
});
