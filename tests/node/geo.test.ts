// Géographie et sortie (Vitest sous Node) : projection Mercator, facteur de zoom, coordonnées en degrés-minutes-secondes, dimensions d'export.
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { load, ev } from './load.js';

const ctx = await load(['src/content/config.ts', 'src/map/maplibre-loader.ts', 'src/core/doc/state.ts', 'src/core/geo/geo.ts']);
const J = (expr: string): any => JSON.parse(JSON.stringify(ev(ctx, expr)));   // valeurs copiées hors du contexte vm (autre royaume)

test('Mercator : aller-retour et projection du centre', () => {
  assert.ok(Math.abs(ev(ctx, 'imerc(merc(47.5861))') - 47.5861) < 1e-12);
  const v = '{center:{lat:47.5,lon:1.3},zoom:14}', r = '{x:0,y:0,w:800,h:1000}';
  assert.deepEqual(J(`project(47.5,1.3,${r},${v})`), { x: 400, y: 500 });
  const back = J(`(()=>{ const p=project(47.6,1.4,${r},${v}); return unproject(p.x,p.y,${r},${v}); })()`);
  assert.ok(Math.abs(back.lat - 47.6) < 1e-9 && Math.abs(back.lon - 1.4) < 1e-9);
});

test('zoomFactor borné entre 0,5 et 2', () => {
  assert.deepEqual(J('[10,12,14,16,20].map(zoomFactor)'), [0.5, 0.5, 1, 2, 2]);
});

test('dms : arrondis et hémisphères', () => {
  assert.equal(ev(ctx, "dms(47.5861,'N','S')"), '47° 35′ 10.0″ N');
  assert.equal(ev(ctx, "dms(1.99999,'E','W')"), '2° 00′ 00.0″ E');
  assert.equal(ev(ctx, "dms(-73.9855,'E','W')"), '73° 59′ 07.8″ W');
});

test('exportSpec : A4 300 DPI, paysage, grand format borné par CANVAS_MAX_PX', () => {
  assert.deepEqual(J("exportSpec(D({output:{format:'a4',orientation:'portrait'}}).output)"), { key: 'a4', name: 'A4', dpi: 300, W: 2480, H: 3508, mm: [210, 297] });
  const l = J("exportSpec(D({output:{format:'a4',orientation:'landscape'}}).output)");
  assert.equal(l.W, 3508); assert.equal(l.H, 2480);
  const big = J("exportSpec(D({output:{format:'50x70'}}).output)");
  assert.ok(big.W * big.H <= ev(ctx, 'CANVAS_MAX_PX') && big.dpi <= 300 && big.dpi % 10 === 0);
});
