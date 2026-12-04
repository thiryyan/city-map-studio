// Mise en page (#119) : la géométrie de chaque gabarit, en portrait et en paysage, comparée à un instantané.
// Mesure de texte factice (tests/node/setup.ts : 5 px par lettre) : seule la logique de mise en page est vérifiée ;
// les largeurs de vraies polices le sont par les affiches de référence (tests/browser).
import {describe, expect, test} from 'vitest';
import {LAYOUTS} from '../../src/content/config.js';
import {geom} from '../../src/render/layout.js';
import {useLive} from '../../src/core/scene.js';
import {D, type Patch} from './support.js';

const round = (v: unknown): unknown => typeof v === 'number' ? Math.round(v * 100) / 100 : Array.isArray(v) ? v.map(round)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, round(x)])) : v;
const at = (patch: Patch, W: number, H: number) => { const s = D(patch); useLive(s, {}); return round(JSON.parse(JSON.stringify(geom(s, W, H)))); };

describe('géométrie par gabarit', () => {
  for (const [layout] of LAYOUTS) {
    test(`${layout} · portrait`, () => expect(at({style: {layout}}, 620, 877)).toMatchSnapshot());
    test(`${layout} · paysage`, () => expect(at({style: {layout}, output: {orientation: 'landscape'}}, 877, 620)).toMatchSnapshot());
  }
  test('illustration : l\'image couvre l\'affiche, sans carte', () => expect(at({kind: 'illustration'}, 620, 877)).toMatchSnapshot());
  for (const compo of ['medallion', 'vignette', 'stacked', 'side-by-side', 'fade'])
    test(`carte + illustration · ${compo}`, () => expect(at({kind: 'map-illustration', illustration: {mix: {compo, shape: 'circle', pos: 'bottom', split: 'half'}}}, 620, 877)).toMatchSnapshot());
  test('deux lieux : deux vues distinctes', () => {
    const g = at({style: {layout: 'diptych'}, places: {place2: {center: {lat: 47.59, lon: 1.34}, zoom: 14.5, marker: {lat: 47.59, lon: 1.34}}}}, 620, 877) as {places: unknown[]};
    expect(g.places).toHaveLength(2);
  });
});

describe('composition : taille, position, jonction, échange des rôles (#182)', () => {
  const mix = (m: Record<string, unknown>, W = 620, H = 877) => at({kind: 'map-illustration', illustration: {mix: {compo: 'medallion', ...m}}}, W, H) as {map: {x: number; y: number; w: number; h: number; shape?: string}; illus: {x: number; y: number; w: number; h: number; shape?: string}};
  test('médaillon : la taille change la forme, la position libre la déplace, 0 et 100 touchent les marges', () => {
    const a = mix({}), b = mix({size: 50}), c = mix({px: 0, py: 0}), d = mix({px: 100, py: 100});
    expect(b.map.w).toBeCloseTo(a.map.w * 0.5, 1);
    expect(c.map.x).toBeLessThan(a.map.x); expect(c.map.y).toBeLessThan(a.map.y);
    expect(d.map.x + d.map.w).toBeLessThanOrEqual(620); expect(d.map.y + d.map.h).toBeLessThanOrEqual(877);
    expect(mix({shape: 'square'}).map.h).toBeCloseTo(a.map.w, 1); expect(mix({shape: 'rect'}).map.h).toBeGreaterThan(a.map.w);
    expect(mix({shape: 'rect'}).map.shape).toBe('rect');
  });
  test('empilé : la jonction libre remplace la part ; côte à côte : la jonction est horizontale', () => {
    const s = (m: Record<string, unknown>) => at({kind: 'map-illustration', illustration: {mix: {compo: 'stacked', ...m}}}, 620, 877) as {illus: {h: number}};
    expect(s({cut: 30}).illus.h).toBeCloseTo(877 * 0.3, 1);
    const v = at({kind: 'map-illustration', illustration: {mix: {compo: 'side-by-side', cut: 70}}}, 877, 620) as {illus: {w: number}};
    expect(v.illus.w).toBeGreaterThan(877 * 0.6);
  });
  test('vignette : la forme de l\'illustration et sa taille se règlent', () => {
    const v = (m: Record<string, unknown>) => at({kind: 'map-illustration', illustration: {mix: {compo: 'vignette', ...m}}}, 620, 877) as {illus: {w: number; h: number; shape: string}};
    expect(v({}).illus.shape).toBe('arch'); expect(v({vshape: 'square'}).illus.h).toBeCloseTo(v({vshape: 'square'}).illus.w, 1);
    expect(v({size: 50}).illus.w).toBeCloseTo(v({}).illus.w * 0.5, 1);
  });
  test('échange : la carte couvre l\'affiche (médaillon, fondu) ou prend la place de l\'autre image', () => {
    const o = mix({swap: true}); expect(o.map).toMatchObject({x: 0, y: 0, w: 620, h: 877}); expect(o.illus.shape).toBe('circle');
    const s0 = at({kind: 'map-illustration', illustration: {mix: {compo: 'stacked'}}}, 620, 877) as {illus: {y: number}; map: {y: number}};
    const s1 = at({kind: 'map-illustration', illustration: {mix: {compo: 'stacked', swap: true}}}, 620, 877) as {illus: {y: number}; map: {y: number}};
    expect(s1.illus.y).toBe(s0.map.y); expect(s1.map.y).toBe(s0.illus.y);
  });
});
