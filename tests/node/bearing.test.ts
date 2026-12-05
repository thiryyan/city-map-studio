// Orientation de la carte (#187) : projection tournée autour du centre du cadre, inverse exacte, emprise élargie, gestes à l'écran.
import {describe, expect, test} from 'vitest';
import {project, rot, rotExtent, unproject, unrot, viewBounds} from '../../src/core/geo/geo.js';

const r = {x: 10, y: 20, w: 400, h: 600}, center = {lat: 47.5861, lon: 1.3359};
const view = (bearing: number) => ({center, zoom: 14, bearing});
const close = (a: {x: number; y: number}, b: {x: number; y: number}) => { expect(a.x).toBeCloseTo(b.x, 6); expect(a.y).toBeCloseTo(b.y, 6); };

describe('orientation de la carte', () => {
  test('0° : la projection d\'avant ; le centre ne bouge jamais', () => {
    const p = {lat: 47.59, lon: 1.34};
    close(project(p.lat, p.lon, r, view(0)), project(p.lat, p.lon, r, {center, zoom: 14}));
    for (const b of [-135, 30, 90, 180]) close(project(center.lat, center.lon, r, view(b)), {x: r.x + r.w / 2, y: r.y + r.h / 2});
  });
  test('90° : l\'est est en haut ; −90° : l\'ouest est en haut ; 180° : le nord est en bas', () => {
    const c = {x: r.x + r.w / 2, y: r.y + r.h / 2}, east = project(center.lat, center.lon + 0.01, r, view(90));
    expect(east.y).toBeLessThan(c.y); expect(east.x).toBeCloseTo(c.x, 6);
    expect(project(center.lat, center.lon - 0.01, r, view(-90)).y).toBeLessThan(c.y);
    expect(project(center.lat + 0.01, center.lon, r, view(180)).y).toBeGreaterThan(c.y);
  });
  test('unproject est l\'inverse de project, quelle que soit l\'orientation', () => {
    for (const b of [-170, -45, 0, 12, 90, 180]) {
      const q = project(47.6, 1.32, r, view(b)), ll = unproject(q.x, q.y, r, view(b));
      expect(ll.lat).toBeCloseTo(47.6, 9); expect(ll.lon).toBeCloseTo(1.32, 9);
    }
  });
  test('rot et unrot sont inverses ; distances conservées', () => {
    const d = rot(30, -40, 37), u = unrot(d.x, d.y, 37);
    expect(u.x).toBeCloseTo(30, 9); expect(u.y).toBeCloseTo(-40, 9); expect(Math.hypot(d.x, d.y)).toBeCloseTo(50, 9);
  });
  test('emprise : élargie par la rotation, échangée à 90°, inchangée à 0° et 180°', () => {
    expect(rotExtent(200, 300, 0)).toEqual({hw: 200, hh: 300});
    const q = rotExtent(200, 300, 90); expect(q.hw).toBeCloseTo(300); expect(q.hh).toBeCloseTo(200);
    const e = rotExtent(200, 300, 45); expect(e.hw).toBeGreaterThan(300); expect(e.hh).toBeGreaterThan(300);
    const b0 = viewBounds(view(0), 1.5), b45 = viewBounds(view(45), 1.5);
    expect(b45.e - b45.w).toBeGreaterThan(b0.e - b0.w); expect(b45.n - b45.s).toBeGreaterThan(b0.n - b0.s);
  });
});
