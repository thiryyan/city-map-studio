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
