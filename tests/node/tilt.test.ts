// Perspective (#187, lot 13) : caméra de MapLibre (champ de 36,87°, caméra à 1,5 × la hauteur du cadre) ; projection et inverse, emprise
// à plat, vue à plat du canevas agrandi ; réglage à plat par défaut, borné à 45°.
import {describe, expect, test} from 'vitest';
import {project, tilt, tiltExtent, unproject, untilt, viewBounds} from '../../src/core/geo/geo.js';
import {flatView, tiltPlan} from '../../src/render/tilt.js';
import {PosterDocSchema} from '../../src/core/doc/schema.js';
import {parseLenient} from '../../src/core/doc/lenient.js';

const view = {center: {lat: 48.85, lon: 2.35}, zoom: 15, marker: {lat: 48.85, lon: 2.35}, bearing: 0, pitch: 40};
const R = {x: 10, y: 20, w: 800, h: 1000};

describe('perspective : projection', () => {
  test('à plat par défaut, bornée à 45°', () => {
    const p = (o: unknown) => parseLenient(PosterDocSchema, o, () => {});
    expect(p({}).places.pitch).toBe(0); expect(p({places: {pitch: 30}}).places.pitch).toBe(30);
    expect(p({places: {pitch: 80}}).places.pitch).toBe(0);   // hors borne : valeur par défaut
  });
  test('tilt et untilt sont inverses ; à 0° : identité', () => {
    for (const [x, y] of [[0, 0], [120, -300], [-250, 400], [399, -499]] as const) {
      const t = tilt(x, y, 35, 1000), u = untilt(t.x, t.y, 35, 1000);
      expect(u.x).toBeCloseTo(x, 6); expect(u.y).toBeCloseTo(y, 6);
    }
    expect(tilt(12, -7, 0, 1000)).toEqual({x: 12, y: -7});
  });
  test('caméra de MapLibre : le centre ne bouge pas ; le haut s\'éloigne (plus serré que le bas) ; facteur cos(p) au centre', () => {
    const h = 1000, a = tilt(0, -100, 45, h), b = tilt(0, 100, 45, h), e = tilt(0, 1e-3, 45, h);
    expect(tilt(0, 0, 45, h)).toEqual({x: 0, y: 0});
    expect(-a.y).toBeLessThan(b.y); expect(-a.y).toBeLessThan(100);
    expect(e.y / 1e-3).toBeCloseTo(Math.cos(Math.PI / 4), 4);
    // bord haut du cadre : 1,5 h / (1,5 cos p − 0,5 sin p) × h/2 à plat (D = 1,5 h)
    const t = untilt(0, -h / 2, 45, h), c = Math.SQRT1_2;
    expect(-t.y).toBeCloseTo(0.75 * h / (1.5 * c - 0.5 * c), 6);
    // largeur : un même décalage à plat paraît plus court plus haut
    expect(tilt(100, -300, 45, h).x).toBeLessThan(tilt(100, 300, 45, h).x);
  });
  test('project et unproject inverses, avec orientation', () => {
    const v = {...view, bearing: 30};
    for (const [px, py] of [[410, 520], [20, 30], [800, 1000], [600, 200]] as const) {
      const ll = unproject(px, py, R, v), p = project(ll.lat, ll.lon, R, v);
      expect(p.x).toBeCloseTo(px, 5); expect(p.y).toBeCloseTo(py, 5);
    }
    expect(project(view.center.lat, view.center.lon, R, view)).toEqual({x: R.x + R.w / 2, y: R.y + R.h / 2});
  });
  test('derrière la caméra : loin hors du cadre', () => {
    const p = tilt(10, 5000, 45, 1000); expect(p.y).toBeGreaterThan(1e6);
  });
});

describe('perspective : emprise à plat', () => {
  test('plus haute vers le haut, plus large que le cadre ; données lues plus loin', () => {
    const e = tiltExtent(400, 500, 45);
    expect(e.hw).toBeGreaterThan(400); expect(e.top).toBeGreaterThan(e.bot); expect(e.bot).toBeGreaterThan(500);   // le bas aussi : raccourci de cos p au centre
    expect(tiltExtent(400, 500, 0)).toEqual({hw: 400, top: 500, bot: 500});
    const flat = viewBounds({...view, pitch: 0}, 1.25), tilted = viewBounds(view, 1.25);
    expect(tilted.n).toBeGreaterThan(flat.n); expect(tilted.e).toBeGreaterThan(flat.e);
  });
  test('vue à plat du canevas agrandi : le centre du cadre tombe en (cx, top) ; même zoom', () => {
    for (const b of [0, 50]) {
      const v = {...view, bearing: b}, pl = tiltPlan(R.w, R.h, v.pitch), f = flatView(v, R.w, R.h, pl);
      expect(f.pitch).toBe(0); expect(f.zoom).toBe(v.zoom);
      const p = project(v.center.lat, v.center.lon, {x: pl.W / 2 - R.w / 2, y: pl.H / 2 - R.h / 2, w: R.w, h: R.h}, f);
      expect(p.x).toBeCloseTo(pl.cx, 6); expect(p.y).toBeCloseTo(pl.top, 6);
    }
  });
  test('chaque point du cadre a sa source dans le canevas à plat', () => {
    const pl = tiltPlan(R.w, R.h, 45);
    for (const [x, y] of [[-400, -500], [400, -500], [-400, 500], [400, 500]] as const) {
      const u = untilt(x, y, 45, R.h); expect(pl.cx + u.x).toBeGreaterThanOrEqual(0); expect(pl.cx + u.x).toBeLessThanOrEqual(pl.W);
      expect(pl.top + u.y).toBeGreaterThanOrEqual(0); expect(pl.top + u.y).toBeLessThanOrEqual(pl.H);
    }
  });
});
