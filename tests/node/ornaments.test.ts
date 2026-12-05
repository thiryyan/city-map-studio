// Ornements (#187, lot 15) : coupés par défaut, rose « Marine » (celle d'origine) ; légende : calques affichés seulement, dans l'ordre ;
// cartouche : pas sur un cœur, centré sur un cercle ; bordure graduée : pas sur une carte en forme, tournée ou en perspective.
import {describe, expect, test} from 'vitest';
import {PosterDocSchema} from '../../src/core/doc/schema.js';
import {parseLenient} from '../../src/core/doc/lenient.js';
import {withScene} from '../../src/core/scene.js';
import {cartoucheBox, drawNeatline, legendRows} from '../../src/render/ornaments-more.js';

const fresh = () => parseLenient(PosterDocSchema, {}, () => {});
describe('ornements du lot 15', () => {
  test('coupés par défaut, rose d\'origine ; style inconnu : rose d\'origine', () => {
    const o = fresh().style.ornaments;
    expect([o.neatline, o.cartouche, o.legend, o.compassStyle]).toEqual([false, false, false, 'marine']);
    expect(parseLenient(PosterDocSchema, {style: {ornaments: {compassStyle: 'zz'}}}, () => {}).style.ornaments.compassStyle).toBe('marine');
  });
  test('légende : eau, rues et les calques affichés, dans l\'ordre', () => {
    const d = fresh();
    expect(withScene({doc: d, ui: {}}, () => legendRows().map(r => r.k))).toEqual(['water', 'parks', 'buildings', 'roads', 'rail']);
    Object.assign(d.style.layers, {parks: false, transit: true, nature: true, ferry: true});
    const rows = withScene({doc: d, ui: {}}, () => legendRows());
    expect(rows.map(r => r.k)).toEqual(['water', 'nature', 'buildings', 'roads', 'rail', 'transit', 'ferry']);
    expect(rows.find(r => r.k === 'ferry')).toMatchObject({line: true, dash: true});
    expect(rows.find(r => r.k === 'water')!.color).toBe(d.style.colors.water);
  });
  test('cartouche : en bas à droite dans le cadre ; centré sur un cercle ; pas sur un cœur', () => {
    const d = fresh(), U = 1000, r = {x: 100, y: 100, w: 800, h: 1000};
    withScene({doc: d, ui: {}}, () => {
      const b = cartoucheBox(r, U)!; expect(b.x + b.w / 2).toBeLessThan(r.x + r.w); expect(b.y + b.h / 2).toBeLessThan(r.y + r.h); expect(b.x).toBeGreaterThan(r.x + r.w / 2);
      expect(cartoucheBox({...r, h: 800, shape: 'circle'}, U)!.x).toBe(r.x + r.w / 2);
      expect(cartoucheBox({...r, shape: 'heart'}, U)).toBeNull();
    });
  });
  test('bordure graduée : refusée sur une forme, une carte tournée ou en perspective', () => {
    const d = fresh(), r = {x: 0, y: 0, w: 800, h: 1000}, ctx = {} as never;
    withScene({doc: d, ui: {}}, () => {
      expect(drawNeatline(ctx, {...r, shape: 'circle'}, d.places, 1000)).toBe(false);
      expect(drawNeatline(ctx, r, {...d.places, bearing: 20}, 1000)).toBe(false);
      expect(drawNeatline(ctx, r, {...d.places, pitch: 20}, 1000)).toBe(false);
    });
  });
});
