// Hiérarchie du tracé (#187) : épaisseur par famille de voies, densité, bout du trait. Oracles relatifs (indépendants de la version de
// Chromium) : l'affiche par défaut est inchangée au pixel près, une densité plus faible laisse plus de terre nue, des grands axes plus
// épais en couvrent davantage, le bout du trait change le dessin ; le style du moteur GPU retire les mêmes classes et porte le même bout.
import {describe, expect, test} from 'vitest';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {buildStyle} from '../../src/map/engines.js';
import {lendDoc} from '../../src/core/doc/store.js';
import {compose, referenceDocs, sizeOf} from './support.js';

const base = new Map(referenceDocs()).get('gabarit-souvenir')!;
const withTrace = (t: Partial<PosterDoc['style']['trace']>): PosterDoc => {
  const d = JSON.parse(JSON.stringify(base)) as PosterDoc; Object.assign(d.style.trace, t); return d;
};
async function pixels(d: PosterDoc) { const [w, h] = sizeOf(d), cv = await compose(d, w, h); return cv.getContext('2d')!.getImageData(0, 0, w, h).data; }
const hexToRgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** Pixels exactement à la couleur de la terre : la carte que les voies ne recouvrent pas */
function bareLand(px: Uint8ClampedArray, hex: string) {
  const [r, g, b] = hexToRgb(hex); let n = 0;
  for (let i = 0; i < px.length; i += 4) if (px[i] === r && px[i + 1] === g && px[i + 2] === b) n++;
  return n;
}
const same = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.length === b.length && a.every((x, i) => x === b[i]);

describe('hiérarchie du tracé (moteur Fichier)', () => {
  test('réglages par défaut explicites : affiche identique au pixel près', async () => {
    expect(same(await pixels(base), await pixels(withTrace({major: 1, minor: 1, path: 1, density: 'full', cap: 'round'})))).toBe(true);
  });
  test('densité : chaque palier laisse au moins autant de terre nue que le précédent, « Essentielle » nettement plus', async () => {
    const land = base.style.colors.land, n: number[] = [];
    for (const density of ['full', 'streets', 'main', 'essential']) n.push(bareLand(await pixels(withTrace({density})), land));
    for (let i = 1; i < n.length; i++) expect(n[i], `palier ${i}`).toBeGreaterThanOrEqual(n[i - 1]!);
    expect(n[3]).toBeGreaterThan(n[0]!);
  });
  test('grands axes épaissis : moins de terre nue ; rues de quartier affinées : plus', async () => {
    const land = base.style.colors.land, ref = bareLand(await pixels(base), land);
    expect(bareLand(await pixels(withTrace({major: 2.5})), land)).toBeLessThan(ref);
    expect(bareLand(await pixels(withTrace({minor: 0.4})), land)).toBeGreaterThan(ref);
  });
  test('bout du trait : carré et net changent le dessin', async () => {
    const ref = await pixels(base);
    expect(same(ref, await pixels(withTrace({cap: 'square', major: 2}))) ).toBe(false);
    expect(same(await pixels(withTrace({major: 2})), await pixels(withTrace({cap: 'butt', major: 2})))).toBe(false);
  });
});

describe('hiérarchie du tracé (style du moteur GPU)', () => {
  const layersOf = async (d: PosterDoc) => {
    const restore = lendDoc(d);   // buildStyle lit le document de l'application
    try { return (buildStyle(1, 1, 1, d.places) as {layers: {id: string; layout?: Record<string, string>; paint?: Record<string, unknown>}[]}).layers; } finally { restore(); }
  };
  test('densité : les classes retirées n\'ont plus de couche', async () => {
    const full = (await layersOf(base)).map(l => l.id), ess = (await layersOf(withTrace({density: 'essential'}))).map(l => l.id);
    for (const id of ['road-path', 'road-service', 'road-minor']) { expect(full).toContain(id); expect(ess).not.toContain(id); }
    expect(ess).toContain('road-primary');
  });
  test('bout du trait et épaisseur par famille', async () => {
    const L = await layersOf(withTrace({cap: 'butt', major: 2})), d = await layersOf(base);
    const road = (ls: typeof L, id: string) => ls.find(l => l.id === id)!;
    expect(road(L, 'road-primary').layout).toEqual({'line-cap': 'butt', 'line-join': 'bevel'});
    expect(road(L, 'road-primary').paint!['line-width']).toBeCloseTo(2 * (road(d, 'road-primary').paint!['line-width'] as number));
    expect(road(L, 'road-minor').paint!['line-width']).toBeCloseTo(road(d, 'road-minor').paint!['line-width'] as number);
  });
});
