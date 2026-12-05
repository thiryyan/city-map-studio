// Débord du cadre (#187, lot 12) : coupé par défaut ; cadre agrandi en px entiers selon la portée ; vue du cadre agrandi à la même
// échelle (largeur × 2^zoom inchangée).
import {describe, expect, test} from 'vitest';
import {DEFAULT_DOC} from '../../src/core/doc/schema.js';
import {withScene} from '../../src/core/scene.js';
import {overflowExt, overflowView} from '../../src/render/overflow.js';
import {worldSize} from '../../src/core/geo/geo.js';

const doc = (reach: number) => ({...DEFAULT_DOC, style: {...DEFAULT_DOC.style, overflow: {water: true, reach, marker: false}}});
describe('débord du cadre', () => {
  test('coupé par défaut', () => expect(DEFAULT_DOC.style.overflow).toEqual({water: false, reach: 8, marker: false}));
  test('cadre agrandi : portée en part de la largeur, bords entiers qui contiennent le cadre', () => {
    const r = {x: 40.4, y: 30.6, w: 500.2, h: 700.7};
    const e = withScene({doc: doc(10), ui: {}}, () => overflowExt(r));
    expect(e.d).toBe(50); expect([e.x, e.y]).toEqual([-10, -20]);
    expect(e.x + e.d).toBeLessThanOrEqual(r.x); expect(e.x + e.w - e.d).toBeGreaterThanOrEqual(r.x + r.w);
    expect(e.y + e.h - e.d).toBeGreaterThanOrEqual(r.y + r.h);
  });
  test('même échelle : largeur × 2^zoom conservée', () => {
    const r = {x: 0, y: 0, w: 600, h: 800}, v = {center: {lat: 47.5, lon: 1.3}, zoom: 14.2, marker: {lat: 47.5, lon: 1.3}, bearing: 20};
    const o = overflowView(v, r, 720);
    expect(worldSize(720, o.zoom)).toBeCloseTo(worldSize(600, v.zoom), 6);
    expect([o.center, o.bearing, o.marker]).toEqual([v.center, v.bearing, v.marker]);
  });
});
