// Tracé manuel (#167) : Douglas-Peucker, Catmull-Rom centripète → Bézier, édition des points, champs du schéma (aucune migration, D6).
import {describe, expect, it} from 'vitest';
import {catmullRomToBezier, DRAWN_MAX, hitVertex, insertIndex, simplify, simplifyTo, toPt, withMoved, withoutPoint, withPoint, type LatLng, type Px} from '../../src/core/route-draw.js';
import {defaultDoc, normDoc} from '../../src/core/doc/schema.js';

const line = (n: number): LatLng[] => Array.from({length: n}, (_, i) => [47 + i * 1e-4, 1 + Math.sin(i / 7) * 3e-4] as LatLng);

describe('simplify (Douglas-Peucker)', () => {
  it('garde les extrémités et supprime les points alignés', () => {
    const pts: LatLng[] = [[0, 0], [1, 1], [2, 2], [3, 3]];
    expect(simplify(pts, 0.01)).toEqual([[0, 0], [3, 3]]);
  });
  it('garde un coin franc', () => {
    expect(simplify([[0, 0], [0, 1], [1, 1]], 0.01)).toEqual([[0, 0], [0, 1], [1, 1]]);
  });
  it('ne dépasse jamais la tolérance d\'écart', () => {
    const pts = line(300), tol = 1e-4, out = simplify(pts, tol);
    expect(out.length).toBeLessThan(pts.length);
    const dist = (p: LatLng, a: LatLng, b: LatLng) => { const dx = b[1] - a[1], dy = b[0] - a[0], L = Math.hypot(dx, dy) || 1e-12; return Math.abs(dy * p[1] - dx * p[0] + b[1] * a[0] - b[0] * a[1]) / L; };
    for (const p of pts) expect(Math.min(...out.slice(1).map((q, i) => dist(p, out[i], q)))).toBeLessThanOrEqual(tol + 1e-12);
  });
});

describe('simplifyTo (budget du lien : 400 points)', () => {
  it('laisse intact un tracé qui tient', () => { const p = line(400); expect(simplifyTo(p, 400)).toBe(p); });
  it('ramène 2 000 points à 400 au plus, extrémités gardées', () => {
    const p = line(2000), s = simplifyTo(p, 400)!;
    expect(s.length).toBeLessThanOrEqual(400); expect(s[0]).toEqual(p[0]); expect(s[s.length - 1]).toEqual(p[p.length - 1]);
  });
  it('renvoie null si la simplification ne suffit pas (le tracé est alors omis)', () => {
    expect(simplifyTo(line(50), 1)).toBeNull();
  });
});

describe('catmullRomToBezier (centripète, α = 0,5)', () => {
  const P: Px[] = [{x: 0, y: 0}, {x: 100, y: 50}, {x: 200, y: 0}, {x: 300, y: 80}];
  it('un segment par intervalle et passe par chaque point', () => {
    const c = catmullRomToBezier(P);
    expect(c).toHaveLength(3);
    c.forEach((s, i) => expect(s.to).toEqual(P[i + 1]));
  });
  it('deux points : segment droit (poignées au tiers)', () => {
    const [s] = catmullRomToBezier([{x: 0, y: 0}, {x: 90, y: 30}]);
    expect(s.c1.x).toBeCloseTo(30, 6); expect(s.c1.y).toBeCloseTo(10, 6); expect(s.c2.x).toBeCloseTo(60, 6); expect(s.c2.y).toBeCloseTo(20, 6);
  });
  it('moins de deux points : rien à tracer ; points confondus ignorés', () => {
    expect(catmullRomToBezier([])).toEqual([]); expect(catmullRomToBezier([{x: 1, y: 1}])).toEqual([]);
    expect(catmullRomToBezier([{x: 0, y: 0}, {x: 0, y: 0}, {x: 10, y: 0}])).toHaveLength(1);
  });
  it('tangente continue entre deux segments (pas de pointe)', () => {
    const c = catmullRomToBezier(P);
    for (let i = 0; i < c.length - 1; i++) {
      const a = c[i], b = c[i + 1], j = a.to;
      const t1 = {x: j.x - a.c2.x, y: j.y - a.c2.y}, t2 = {x: b.c1.x - j.x, y: b.c1.y - j.y};
      expect(t1.x * t2.y - t1.y * t2.x).toBeCloseTo(0, 6);   // colinéaires
      expect(t1.x * t2.x + t1.y * t2.y).toBeGreaterThan(0);   // même sens
    }
  });
  it('points serrés puis éloignés : aucune valeur non finie, aucun dépassement démesuré', () => {
    const tight: Px[] = [{x: 0, y: 0}, {x: 1, y: 0}, {x: 2, y: 0}, {x: 300, y: 0}];
    for (const s of catmullRomToBezier(tight)) for (const q of [s.c1, s.c2, s.to]) { expect(Number.isFinite(q.x) && Number.isFinite(q.y)).toBe(true); expect(q.x).toBeGreaterThan(-50); expect(q.x).toBeLessThan(400); }
  });
});

describe('édition des points', () => {
  const px: Px[] = [{x: 0, y: 0}, {x: 100, y: 0}, {x: 200, y: 0}];
  it('hitVertex : le point le plus proche dans le rayon, sinon −1', () => {
    expect(hitVertex({x: 105, y: 5}, px, 22)).toBe(1); expect(hitVertex({x: 150, y: 80}, px, 22)).toBe(-1);
  });
  it('insertIndex : prolonge le tracé, ou s\'insère sur un segment touché', () => {
    expect(insertIndex({x: 300, y: 0}, px, 14)).toBe(3);   // loin : après le dernier
    expect(insertIndex({x: 50, y: 6}, px, 14)).toBe(1);    // sur le premier segment
    expect(insertIndex({x: 150, y: 9}, px, 14)).toBe(2);
    expect(insertIndex({x: 10, y: 0}, [], 14)).toBe(0);
  });
  it('withPoint, withMoved, withoutPoint : copies, jamais le tableau d\'origine', () => {
    const a: LatLng[] = [[1, 1], [2, 2]];
    expect(withPoint(a, 1, [9, 9])).toEqual([[1, 1], [9, 9], [2, 2]]); expect(withMoved(a, 0, [5, 5])).toEqual([[5, 5], [2, 2]]); expect(withoutPoint(a, 1)).toEqual([[1, 1]]);
    expect(a).toEqual([[1, 1], [2, 2]]);
  });
  it(`refuse un point au-delà de ${DRAWN_MAX}`, () => { expect(withPoint(line(DRAWN_MAX), 0, [0, 0])).toBeNull(); });
  it('toPt arrondit à 6 décimales', () => { expect(toPt(47.58612345678, 1.33599999999)).toEqual([47.586123, 1.336]); });
});

describe('schéma : mode et lissage sont des champs avec défaut (aucune migration)', () => {
  it('un itinéraire d\'avant le lot 2 se lit comme un tracé importé, droit', () => {
    const d = normDoc({places: {route: {name: 'GR', pts: [[47, 1], [47.1, 1.1]], show: true}}});
    expect(d.places.route).toMatchObject({mode: 'gpx', smooth: false});
  });
  it('un tracé dessiné et lissé est conservé', () => {
    const d = normDoc({places: {route: {name: '', pts: [[47, 1], [47.1, 1.1], [47.2, 1.0]], mode: 'drawn', smooth: true}}});
    expect(d.places.route).toMatchObject({mode: 'drawn', smooth: true}); expect(d.places.route!.pts).toHaveLength(3);
  });
  it('un mode inconnu reprend « gpx » ; un tracé d\'un seul point est retiré', () => {
    expect(normDoc({places: {route: {pts: [[47, 1], [47.1, 1.1]], mode: 'x'}}}).places.route!.mode).toBe('gpx');
    expect(normDoc({places: {route: {pts: [[47, 1]], mode: 'drawn'}}}).places.route).toBeNull();
  });
  it('l\'affiche par défaut n\'a pas d\'itinéraire', () => { expect(defaultDoc().places.route).toBeNull(); });
});
