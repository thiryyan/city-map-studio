// Calques du lot 4 (#187) : métro et tramway, nature, ferries ; ponts et tunnels. Petite ville synthétique dessinée par drawVectors
// (moteur Fichier) et style du moteur GPU. Oracles relatifs, sans image de référence : un calque masqué ne dessine rien (pixel près),
// un calque affiché ajoute sa teinte ; tunnels masqués < pointillés < estompés en encre de rue ; ponts soulignés = deux filets.
import {describe, expect, test} from 'vitest';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {lendDoc} from '../../src/core/doc/store.js';
import {buildStyle, parseOsm} from '../../src/map/engines.js';
import {BRIDGE_INK, drawVectors, FERRY_INK, fxInk, TRANSIT_INK} from '../../src/render/vectors.js';
import {extraColors} from '../../src/render/layer-paint.js';
import {withScene} from '../../src/core/scene.js';
import {referenceDocs} from './support.js';

const base = new Map(referenceDocs()).get('gabarit-souvenir')!;
const edit = (f: (d: PosterDoc) => void): PosterDoc => { const d = JSON.parse(JSON.stringify(base)) as PosterDoc; f(d); return d; };
const {lat: LA, lon: LO} = base.places.center, Z = 16;
const way = (id: number, tags: Record<string, string>, pts: [number, number][]) => ({type: 'way', id, tags, geometry: pts.map(([dy, dx]) => ({lat: LA + dy, lon: LO + dx}))});
const sq = (y: number, x: number, s: number): [number, number][] => [[y, x], [y, x + s], [y + s, x + s], [y + s, x], [y, x]];
const ROAD: [number, number][] = [[0, -0.004], [0, 0.004]], RAIL: [number, number][] = [[-0.0015, -0.004], [-0.0015, 0.004]];
const plain = [way(1, {highway: 'primary'}, ROAD), way(2, {highway: 'primary'}, [[0.001, -0.004], [0.001, 0.004]])];
const rich = [way(1, {highway: 'primary', bridge: 'yes'}, ROAD), way(2, {highway: 'primary', tunnel: 'yes'}, [[0.001, -0.004], [0.001, 0.004]]),
  way(3, {railway: 'tram'}, RAIL), way(4, {railway: 'subway', tunnel: 'yes'}, [[-0.002, -0.004], [-0.002, 0.004]]),
  way(5, {route: 'ferry'}, [[0.0015, -0.004], [0.0015, 0.004]]), way(6, {natural: 'wetland'}, sq(-0.0012, -0.003, 0.001)), way(7, {landuse: 'farmland'}, sq(-0.0012, 0.001, 0.001))];
const plainOf = (els: object[]) => parseOsm({elements: JSON.parse(JSON.stringify(els))});

function draw(d: PosterDoc, els: object[]) {
  const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 900; const ctx = cv.getContext('2d')!;
  ctx.fillStyle = d.style.colors.land; ctx.fillRect(0, 0, 1200, 900);
  withScene({doc: d, ui: {}}, () => drawVectors(ctx, {x: 0, y: 0, w: 1200, h: 900}, plainOf(els), {...d.places, zoom: Z, bearing: 0}));
  return ctx.getImageData(0, 0, 1200, 900).data;
}
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const count = (px: Uint8ClampedArray, hex: string) => { const [r, g, b] = rgb(hex); let n = 0; for (let i = 0; i < px.length; i += 4) if (Math.abs(px[i]! - r!) + Math.abs(px[i + 1]! - g!) + Math.abs(px[i + 2]! - b!) <= 3) n++; return n; };
const same = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.length === b.length && a.every((x, i) => x === b[i]);
const ink = (d: PosterDoc, f: () => string) => withScene({doc: d, ui: {}}, f);

describe('calques du lot 4 (lecture des données)', () => {
  test('parseOsm range tram et métro, nature, ferries ; ponts et tunnels marqués', () => {
    const o = plainOf(rich);
    expect(o.transit.length).toBe(2); expect(o.transit.filter(f => f.tunnel).length).toBe(1);
    expect(o.nature.length).toBe(2); expect(o.ferries.length).toBe(1); expect(o.rails.length).toBe(0);
    expect(o.roads.primary!.map(f => [!!f.bridge, !!f.tunnel])).toEqual([[true, false], [false, true]]);
  });
});

describe('calques du lot 4 (moteur Fichier)', () => {
  test('par défaut : calques nouveaux sans effet, un pont tracé comme une rue (au pixel près)', () => {
    const d = edit(() => {});
    const tunnelPlain = [plain[0], way(2, {highway: 'primary', tunnel: 'yes'}, [[0.001, -0.004], [0.001, 0.004]])];
    expect(same(draw(d, rich), draw(d, tunnelPlain))).toBe(true);
  });
  test('chaque calque affiché ajoute sa teinte', () => {
    const d0 = edit(() => {}), px0 = draw(d0, rich), c = d0.style.colors, x = withScene({doc: d0, ui: {}}, () => extraColors(c, d0.style.layerTone, h => fxInk(h, TRANSIT_INK)));
    const nat = edit(d => { d.style.layers.nature = true; }), tr = edit(d => { d.style.layers.transit = true; }), fe = edit(d => { d.style.layers.ferry = true; });
    expect(count(draw(nat, rich), x.nature)).toBeGreaterThan(count(px0, x.nature) + 100);
    expect(count(draw(tr, rich), x.transit)).toBeGreaterThan(count(px0, x.transit) + 50);
    const fi = ink(fe, () => fxInk(c.water, FERRY_INK));
    expect(count(draw(fe, rich), fi)).toBeGreaterThan(count(px0, fi) + 50);
  });
  test('tunnels : masqués < pointillés < estompés en pixels touchés ; pointillés plus foncés qu\'estompés', () => {
    const land = base.style.colors.land, els = [way(2, {highway: 'primary', tunnel: 'yes'}, [[0.001, -0.004], [0.001, 0.004]])];
    const bare = (t: string) => count(draw(edit(d => { d.style.trace.tunnels = t as never; }), els), land);
    const [faded, dashed, hidden] = ['faded', 'dashed', 'hidden'].map(bare);
    expect(hidden).toBe(1200 * 900); expect(dashed).toBeGreaterThan(faded!); expect(dashed).toBeLessThan(hidden!);
  });
  test('ponts soulignés : des filets apparaissent autour du pont, et seulement avec le réglage', () => {
    const d = edit(d => { d.style.trace.bridges = true; }), cas = ink(d, () => fxInk(d.style.colors.land, BRIDGE_INK));
    expect(count(draw(d, rich), cas)).toBeGreaterThan(200);
    expect(count(draw(base, rich), cas)).toBeLessThan(20);
  });
});

describe('calques du lot 4 (style GPU)', () => {
  const ids = (d: PosterDoc) => { const r = lendDoc(d); try { return withScene({doc: d, ui: {}}, () => (buildStyle(1, 1, 1, d.places) as {layers: {id: string; filter?: unknown}[]}).layers); } finally { r(); } };
  test('par défaut : aucune couche nouvelle, rues sans filtre de pont ni de tunnel', () => {
    const L = ids(base), names = L.map(l => l.id);
    for (const id of ['nature', 'ferry', 'transit', 'transit-tunnel']) expect(names).not.toContain(id);
    expect(names.some(n => n.includes('bridge') || n.endsWith('-tunnel'))).toBe(false);
    expect(JSON.stringify(L.filter(l => l.id.startsWith('road-')).map(l => l.filter))).not.toContain('brunnel');
  });
  test('calques, ponts et tunnels : couches attendues, dans l\'ordre', () => {
    const L = ids(edit(d => { Object.assign(d.style.layers, {transit: true, nature: true, ferry: true}); Object.assign(d.style.trace, {bridges: true, tunnels: 'dashed'}); })), n = L.map(l => l.id);
    for (const id of ['nature', 'ferry', 'transit', 'transit-tunnel', 'road-primary-tunnel', 'bridge-case-primary', 'road-bridge-primary']) expect(n).toContain(id);
    expect(n.indexOf('nature')).toBeLessThan(n.indexOf('park')); expect(n.indexOf('ferry')).toBeGreaterThan(n.indexOf('water'));
    expect(n.indexOf('bridge-case-minor')).toBeGreaterThan(n.indexOf('road-primary')); expect(n.indexOf('road-bridge-primary')).toBeGreaterThan(n.indexOf('bridge-case-primary'));
    const H = ids(edit(d => { d.style.trace.tunnels = 'hidden'; })).map(l => l.id);
    expect(H.some(x => x.endsWith('-tunnel'))).toBe(false);
  });
});
