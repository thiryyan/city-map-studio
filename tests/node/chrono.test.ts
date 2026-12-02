// Chronologie (#152) : schéma (6 lieux, dates courtes, style du trait), légende datée, cadrage et ordre des lieux.
import {describe, expect, test} from 'vitest';
import {clipToFit, fitPlacesView, friezeSteps, swapPlaces} from '../../src/core/chrono.js';
import {geom} from '../../src/render/layout.js';
import {needsFrieze, traitsOf} from '../../src/content/layouts/index.js';
import {MAX_EXTRA_PLACES} from '../../src/core/doc/schema.js';
import {useLive} from '../../src/core/scene.js';
import {textLine} from '../../src/core/geo/geo.js';
import {D} from './support.js';

const at = (lat: number, lon: number, label = '', date = '') => ({lat, lon, label, date});
const legend = (places: Record<string, unknown>, kind = 'map') => { useLive(D({kind, places}), {}); return textLine('legend'); };

describe('schéma', () => {
  test('six lieux au plus (le principal et cinq de plus), au lieu de trois', () => {
    expect(MAX_EXTRA_PLACES).toBe(5);
    const many = Array.from({length: 9}, (_, i) => at(47 + i / 100, 1, 'L' + i));
    expect(D({places: {markers2: many}}).places.markers2).toHaveLength(5);
  });
  test('dates : texte libre court (20 caractères au plus), vide par défaut ; un document sans date garde ses lieux', () => {
    const d = D({places: {markerDate: '2009', markers2: [{lat: 47, lon: 1, label: 'A', date: 'Juin 2014 — le grand jour, enfin !'}, {lat: 48, lon: 2, label: 'B'}]}});
    expect(d.places.markerDate).toBe('2009');
    expect(d.places.markers2.map(p => p.date)).toEqual(['Juin 2014 — le grand', '']);
    expect(D().places.markerDate).toBe('');
  });
  test('style du trait : par défaut le trait d\'avant (droit, pointillé, couleur du repère, épaisseur 1) ; valeurs hors bornes ramenées', () => {
    expect(D().places.linkStyle).toEqual({shape: 'line', dash: true, color: 'marker', width: 1});
    expect(D({places: {linkStyle: {shape: 'arc', dash: false, color: 'frame', width: 2.5}}}).places.linkStyle).toEqual({shape: 'arc', dash: false, color: 'frame', width: 2.5});
    const bad = D({places: {linkStyle: {shape: 'spirale', width: 99}}}).places.linkStyle;
    expect([bad.shape, bad.width]).toEqual(['line', 1]);
  });
});

describe('légende', () => {
  test('« 1  Rencontre, 2009 · 2  Mariage, 2014 · 3  Notre maison, 2018 »', () => {
    expect(legend({numbered: true, markerLabel: 'Rencontre', markerDate: '2009',
      markers2: [at(47.1, 1.1, 'Mariage', '2014'), at(47.2, 1.2, 'Notre maison', '2018')]})).toBe('1  Rencontre, 2009   ·   2  Mariage, 2014   ·   3  Notre maison, 2018');
  });
  test('un lieu sans nom garde sa date ; sans nom ni date, il est omis ; sans date, la légende d\'avant est inchangée', () => {
    expect(legend({numbered: true, markerLabel: 'A', markers2: [at(47.1, 1.1, '', '2014'), at(47.2, 1.2)]})).toBe('1  A   ·   2  2014');
    expect(legend({numbered: true, markerLabel: 'Rencontre', markers2: [at(47.1, 1.1, 'Mariage')]})).toBe('1  Rencontre   ·   2  Mariage');
  });
  test('six lieux numérotés ; rien sans numérotation, sans lieu de plus ni en mode Illustration', () => {
    const six = Array.from({length: 5}, (_, i) => at(47 + i / 10, 1, 'L' + (i + 2), String(2010 + i)));
    expect(legend({numbered: true, markerLabel: 'L1', markerDate: '2009', markers2: six}).split('   ·   ')).toHaveLength(6);
    expect(legend({numbered: false, markerLabel: 'A', markers2: six})).toBe('');
    expect(legend({numbered: true, markerLabel: 'A'})).toBe('');
    expect(legend({numbered: true, markerLabel: 'A', markers2: six}, 'illustration')).toBe('');
  });
});

describe('cadrage et ordre', () => {
  const slot = {w: 600, h: 800};
  test('un seul lieu : rien à cadrer', () => expect(fitPlacesView({lat: 47, lon: 1}, [], slot)).toBeNull());
  test('le centre est celui de l\'emprise et tous les lieux tiennent dans le cadre', () => {
    const v = fitPlacesView({lat: 47.5, lon: 1.3}, [{lat: 47.6, lon: 1.5}, {lat: 47.4, lon: 1.1}], slot)!;
    expect(v.lon).toBeCloseTo(1.3, 9); expect(v.lat).toBeCloseTo(47.5, 2);
    expect(v.zoom).toBeGreaterThanOrEqual(10); expect(v.zoom).toBeLessThanOrEqual(18);
    const wide = fitPlacesView({lat: 47.5, lon: 1.3}, [{lat: 47.6, lon: 1.5}, {lat: 47.4, lon: 1.1}, {lat: 47.5, lon: 2.3}], slot)!;
    expect(wide.zoom).toBeLessThan(v.zoom);   // plus étendu : zoom plus faible
  });
  test('bornes du zoom : lieux confondus → 18, continents → 10', () => {
    expect(fitPlacesView({lat: 47, lon: 1}, [{lat: 47, lon: 1}], slot)!.zoom).toBe(18);
    expect(fitPlacesView({lat: 48, lon: 2}, [{lat: -33, lon: 151}], slot)!.zoom).toBe(10);
  });
  test('ordre : l\'échange emporte nom, date et position ; indices hors liste sans effet', () => {
    const main = {marker: {lat: 1, lon: 1}, label: 'Rencontre', date: '2009'}, ex = [at(2, 2, 'Mariage', '2014'), at(3, 3, 'Maison', '2018')];
    const s = swapPlaces(main, ex, 0, 1);
    expect(s.map(p => [p.label, p.date, p.lat])).toEqual([['Mariage', '2014', 2], ['Rencontre', '2009', 1], ['Maison', '2018', 3]]);
    expect(swapPlaces(main, ex, 1, 2).map(p => p.label)).toEqual(['Rencontre', 'Maison', 'Mariage']);
    expect(swapPlaces(main, ex, 0, 3).map(p => p.label)).toEqual(['Rencontre', 'Mariage', 'Maison']);
    expect(swapPlaces(main, ex, -1, 1).map(p => p.label)).toEqual(['Rencontre', 'Mariage', 'Maison']);
  });
});

describe('frise (gabarit « Frise »)', () => {
  const p = (label: string, date: string) => ({label, date});
  test('étapes : le principal puis les lieux de plus, dans l\'ordre ; un nom absent garde son rang ; un seul lieu : pas de frise', () => {
    expect(friezeSteps(p('Rencontre', ' 2009 '), [p('Mariage', 'Juin 2014'), p('', '')])).toEqual([
      {n: 1, date: '2009', label: 'Rencontre'}, {n: 2, date: 'Juin 2014', label: 'Mariage'}, {n: 3, date: '', label: 'Lieu 3'}]);
    expect(friezeSteps(p('Seul', '2009'), [])).toEqual([]);
  });
  test('texte tronqué : entier s\'il tient, sinon le plus long début avec « … »', () => {
    const fits = (n: number) => (s: string) => [...s].length <= n;
    expect(clipToFit('Mariage', fits(10))).toBe('Mariage');
    expect(clipToFit('Notre maison à la campagne', fits(12))).toBe('Notre maiso…');   // 12 caractères, « … » compris
    expect(clipToFit('Notre maison à la campagne', fits(12)).length).toBeLessThanOrEqual(13);
    expect(clipToFit('Mariage', fits(0))).toBe('…');
  });
  test('registre : gabarit à frise, ni Deux lieux ni Ciel, sans légende numérotée dans le cartouche', () => {
    expect(needsFrieze('frieze')).toBe(true); expect(needsFrieze('classic')).toBe(false);
    expect(traitsOf('frieze').family).toBe('map'); expect(traitsOf('frieze').only).not.toContain('legend');
  });
  test.each([['portrait', 620, 877], ['paysage', 877, 620]] as const)('mise en page %s : la frise est dans l\'affiche, hors de la carte et du cartouche', (_o, W, H) => {
    const d = D({style: {layout: 'frieze'}, output: {orientation: W > H ? 'landscape' : 'portrait'}}); useLive(d, {} as never);
    const g = geom(d, W, H), z = g.aux!.frieze, mp = g.map, t = g.text!;
    expect(z.w).toBeGreaterThan(0); expect(z.h).toBeGreaterThan(0);
    expect(z.x).toBeGreaterThanOrEqual(0); expect(z.x + z.w).toBeLessThanOrEqual(W); expect(z.y).toBeGreaterThanOrEqual(0); expect(z.y + z.h).toBeLessThanOrEqual(H);
    const apart = (a: {x: number; y: number; w: number; h: number}, b: {x: number; y: number; w: number; h: number}) => a.x + a.w <= b.x + 0.5 || b.x + b.w <= a.x + 0.5 || a.y + a.h <= b.y + 0.5 || b.y + b.h <= a.y + 0.5;
    expect(apart(z, mp)).toBe(true);
    expect(z.y + z.h <= t.y0 + 0.5).toBe(true);   // le cartouche commence sous la frise
  });
});
