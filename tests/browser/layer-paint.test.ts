// Réglages par calque (#187, lot 3) : traitement et intensité, sur les deux moteurs. Oracles relatifs (sans image de référence) :
// défaut identique au pixel près, eau en contour = moins d'eau peinte, intensité = eau plus proche de la terre ; style GPU cohérent.
import {describe, expect, test} from 'vitest';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {lendDoc} from '../../src/core/doc/store.js';
import {buildStyle} from '../../src/map/engines.js';
import {compose, referenceDocs, sizeOf} from './support.js';

const base = new Map(referenceDocs()).get('gabarit-souvenir')!;
const edit = (f: (d: PosterDoc) => void): PosterDoc => { const d = JSON.parse(JSON.stringify(base)) as PosterDoc; f(d); return d; };
async function pixels(d: PosterDoc) { const [w, h] = sizeOf(d), cv = await compose(d, w, h); return cv.getContext('2d')!.getImageData(0, 0, w, h).data; }
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const count = (px: Uint8ClampedArray, hex: string) => { const [r, g, b] = rgb(hex); let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] === r && px[i + 1] === g && px[i + 2] === b) n++; return n; };
const same = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.length === b.length && a.every((x, i) => x === b[i]);

describe('réglages par calque (moteur Fichier)', () => {
  test('défaut explicite : affiche identique au pixel près', async () => {
    expect(same(await pixels(base), await pixels(edit(d => { d.style.layerTone = {water: 1, parks: 1, buildings: 1, rail: 1}; d.style.effects.waterOutline = false; d.style.effects.parkOutline = false; })))).toBe(true);
  });
  test('eau en contour : bien moins de pixels à la couleur de l\'eau, plus de terre', async () => {
    const c = base.style.colors, a = await pixels(base), b = await pixels(edit(d => { d.style.effects.waterOutline = true; }));
    expect(count(b, c.water)).toBeLessThan(count(a, c.water) * 0.5);
    expect(count(b, c.land)).toBeGreaterThan(count(a, c.land));
  });
  test('parcs en contour : moins de parc peint', async () => {
    const c = base.style.colors, a = await pixels(base), b = await pixels(edit(d => { d.style.effects.parkOutline = true; }));
    expect(count(b, c.park)).toBeLessThan(count(a, c.park));
  });
  test('intensité de l\'eau à 40 % : la teinte de l\'eau disparaît, remplacée par une teinte mêlée à la terre', async () => {
    const c = base.style.colors, b = await pixels(edit(d => { d.style.layerTone.water = 0.4; }));
    expect(count(b, c.water)).toBe(0);
  });
});

describe('réglages par calque (style GPU)', () => {
  const layers = (d: PosterDoc) => { const r = lendDoc(d); try { return (buildStyle(1, 1, 1, d.places) as {layers: {id: string; type: string; paint: Record<string, unknown>}[]}).layers; } finally { r(); } };
  test('contours : eau et parcs en lignes ; intensité : couleur mêlée', () => {
    const L = layers(edit(d => { d.style.effects.waterOutline = true; d.style.effects.parkOutline = true; d.style.layerTone.buildings = 0.5; }));
    const by = (id: string) => L.find(l => l.id === id)!;
    expect(by('water').type).toBe('line'); expect(by('park').type).toBe('line'); expect(by('landcover').type).toBe('line');
    expect(by('building').paint['fill-color']).not.toBe(base.style.colors.building);
    const D = layers(base);
    expect(D.find(l => l.id === 'water')!.type).toBe('fill'); expect(D.find(l => l.id === 'building')!.paint['fill-color']).toBe(base.style.colors.building);
  });
});
