// Ondes de distance (#187, lot 17) : coupées par défaut ; pas rond, dernière onde dans le cadre ; distances lisibles ; cercles
// géographiques projetés (ronds à plat, à distance juste du repère, aplatis en perspective).
import {describe, expect, test} from 'vitest';
import {PosterDocSchema} from '../../src/core/doc/schema.js';
import {parseLenient} from '../../src/core/doc/lenient.js';
import {project} from '../../src/core/geo/geo.js';
import {NICE_M, metersPerPx} from '../../src/render/poster-ornaments.js';
import {RINGS_REACH, arcPositions, ringAlpha, ringCount, ringLabel, ringPath, ringPoint, ringSpecs, ringStep, walkMeters} from '../../src/render/rings.js';
import {distancesText, parseDistances, ringsClipped} from '../../src/render/rings-tools.js';

const r = {x: 0, y: 0, w: 800, h: 1000}, at = {lat: 48.8566, lon: 2.3522};
const view = (zoom: number, o = {}) => ({center: at, marker: at, zoom, bearing: 0, pitch: 0, ...o});
describe('ondes de distance', () => {
  test('coupées par défaut : 3 ondes, distances écrites, trait plein ; nombre hors bornes : valeur par défaut', () => {
    const d = parseLenient(PosterDocSchema, {}, () => {});
    expect(d.style.rings).toEqual({on: false, count: 3, labels: true, dash: false, mode: 'auto', step: 1000, start: 500, walk: 5, dists: [300, 1000, 3000],
      lblPos: 'top', lblAngle: 45, color: 'marker', ink: '#d0312d', width: 1, fade: 'out', fill: 'none', accent: 0});
    expect(parseLenient(PosterDocSchema, {style: {rings: {count: 40}}}, () => {}).style.rings.count).toBe(3);
  });
  test('affiche existante (quatre champs seulement) : mode automatique, aucun changement de rendu', () => {
    const o = parseLenient(PosterDocSchema, {style: {rings: {on: true, count: 4, labels: false, dash: true}}}, () => {}).style.rings;
    expect(o).toMatchObject({on: true, count: 4, labels: false, dash: true, mode: 'auto', fade: 'out', fill: 'none', lblPos: 'top', accent: 0, width: 1});
  });
  test('réglages invalides : valeur par défaut champ par champ ; distances triées, sans doublon, six au plus', () => {
    const o = parseLenient(PosterDocSchema, {style: {rings: {mode: 'zigzag', step: 777, width: 99, fade: 3, color: 'rose', ink: 'rouge', dists: [5000, 300, 300, 1000, 2000, 4000, 6000, 7000]}}}, () => {}).style.rings;
    expect(o).toMatchObject({mode: 'auto', step: 1000, width: 1, fade: 'out', color: 'marker', ink: '#d0312d'});
    expect(o.dists).toEqual([300, 1000, 2000, 4000, 5000, 6000]);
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
  test('modes d\'espacement : pas fixe, progressif, temps de marche, distances saisies, automatique', () => {
    const base = parseLenient(PosterDocSchema, {}, () => {}).style.rings, v = view(14), specs = (o: object) => ringSpecs(r, v, {...base, ...o});
    expect(specs({mode: 'fixed', step: 1000}).map(s => s.label)).toEqual(['1 km', '2 km', '3 km']);
    expect(specs({mode: 'fixed', step: 250, count: 4}).map(s => s.m)).toEqual([250, 500, 750, 1000]);
    expect(specs({mode: 'growing', start: 500, count: 4}).map(s => s.label)).toEqual(['500 m', '1 km', '2 km', '4 km']);
    expect(specs({mode: 'walk', walk: 5}).map(s => s.label)).toEqual(['5 min', '10 min', '15 min']);
    expect(specs({mode: 'walk', walk: 10, count: 2}).map(s => Math.round(s.m))).toEqual([833, 1667]);
    expect(specs({mode: 'custom', dists: [3000, 300, 1000]}).map(s => s.label)).toEqual(['300 m', '1 km', '3 km']);
    expect(specs({mode: 'auto', count: 3}).map(s => s.m)).toEqual([1, 2, 3].map(i => ringStep(r, v, 3) * i));
    expect(walkMeters(60)).toBe(5000);
  });
  test('nombre d\'ondes : le nombre de distances saisies en mode personnalisé', () => {
    const base = parseLenient(PosterDocSchema, {}, () => {}).style.rings;
    expect(ringCount({...base, mode: 'custom', dists: [300, 1000]})).toBe(2);
    expect(ringCount({...base, mode: 'walk', count: 5})).toBe(5);
  });
  test('saisie des distances : unités, virgule décimale, sans unité, rejets', () => {
    expect(parseDistances('300 m 1 km 2,5 km')).toEqual([300, 1000, 2500]);
    expect(parseDistances('3; 0,5; 800')).toEqual([500, 800, 3000]);
    expect(parseDistances('1 km, 1000 m, 1')).toEqual([1000]);
    expect(parseDistances('2,5km\n500m')).toEqual([500, 2500]);
    expect(parseDistances('abc, 5 m, 200000 m, -3')).toEqual([]);
    expect(parseDistances('1 2 3 4 5 6 7 8')).toHaveLength(6);
    expect(distancesText([300, 1000, 2500])).toBe('300 m, 1 km, 2,5 km');
    expect(parseDistances(distancesText([300, 1000, 2500]))).toEqual([300, 1000, 2500]);
  });
  test('onde coupée par le cadre : seulement si la plus grande dépasse la demi-dimension la plus courte', () => {
    const base = parseLenient(PosterDocSchema, {}, () => {}).style.rings, v = view(14), half = Math.min(r.w, r.h) / 2 * metersPerPx(v, r.w);
    expect(ringsClipped(r, v, {...base, mode: 'custom', dists: [Math.round(half * 0.5)]})).toBe(false);
    expect(ringsClipped(r, v, {...base, mode: 'custom', dists: [Math.round(half * 1.5)]})).toBe(true);
    expect(ringsClipped(r, v, {...base, mode: 'auto'})).toBe(false);   // le pas automatique tient toujours dans le cadre
  });
  test('étiquette à l\'angle : 0° au nord du repère, 90° à l\'est, sur le cercle', () => {
    const v = view(14), c = project(at.lat, at.lon, r, v), px = 1000 / metersPerPx(v, r.w);
    const n = ringPoint(at.lat, at.lon, 1000, 0, r, v), e = ringPoint(at.lat, at.lon, 1000, Math.PI / 2, r, v);
    expect(n.x).toBeCloseTo(c.x, 3); expect(c.y - n.y).toBeCloseTo(px, 0);
    expect(e.y).toBeCloseTo(c.y, 3); expect(e.x - c.x).toBeCloseTo(px, 0);
    expect(ringPath(at.lat, at.lon, 1000, r, v)[0]).toEqual(n);
  });
  test('texte le long de l\'arc : centré au haut du cercle, lettres tournées avec la courbe, toujours à l\'endroit', () => {
    const v = view(14), poly = ringPath(at.lat, at.lon, 1000, r, v, 240), top = poly[0]!, w = [8, 8, 8, 8, 8];
    const p = arcPositions(poly, w), mid = p[2]!;
    expect(Math.hypot(mid.x - top.x, mid.y - top.y)).toBeLessThan(0.5);   // lettre du milieu au haut du cercle
    expect(p[0]!.x).toBeLessThan(mid.x); expect(p[4]!.x).toBeGreaterThan(mid.x);   // se lit de gauche à droite
    expect(p[0]!.rot).toBeLessThan(0); expect(p[4]!.rot).toBeGreaterThan(0);   // elles suivent la courbure
    for (const q of p) expect(Math.cos(q.rot)).toBeGreaterThan(0);
    // carte tournée de 180° : le haut du cercle est en bas, le texte reste à l'endroit
    const t = ringPath(at.lat, at.lon, 1000, r, view(14, {bearing: 180}), 240), q = arcPositions(t, w);
    for (const l of q) expect(Math.cos(l.rot)).toBeGreaterThan(0);
    expect(q[0]!.x).toBeLessThan(q[4]!.x);
  });
  test('opacité : profils, onde mise en valeur pleine et les autres plus discrètes', () => {
    const o = {...parseLenient(PosterDocSchema, {}, () => {}).style.rings};
    expect(ringAlpha(o, 0, 3)).toBeGreaterThan(ringAlpha(o, 2, 3));
    expect(ringAlpha({...o, fade: 'flat'}, 0, 3)).toBe(ringAlpha({...o, fade: 'flat'}, 2, 3));
    expect(ringAlpha({...o, fade: 'in'}, 0, 3)).toBeLessThan(ringAlpha({...o, fade: 'in'}, 2, 3));
    expect(ringAlpha({...o, accent: 2}, 1, 3)).toBe(1);
    expect(ringAlpha({...o, accent: 2}, 0, 3)).toBeLessThan(ringAlpha(o, 0, 3));
  });
});
