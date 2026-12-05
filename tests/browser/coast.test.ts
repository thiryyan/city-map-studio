// Ligne de côte (#187, lot 8) : sur l'affiche composée par le chemin de l'export, le trait ajoute des pixels à l'encre de la rive, le
// double trait davantage ; rien avec l'eau en contour. Style GPU : couches « coast », « coast-outer », « coast-gap ». Oracles relatifs.
import {describe, expect, test} from 'vitest';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {lendDoc} from '../../src/core/doc/store.js';
import {buildStyle} from '../../src/map/engines.js';
import {withScene} from '../../src/core/scene.js';
import {compose, referenceDocs, sizeOf} from './support.js';

const base = new Map(referenceDocs()).get('gabarit-souvenir')!;
const edit = (f: (d: PosterDoc) => void): PosterDoc => { const d = JSON.parse(JSON.stringify(base)) as PosterDoc; f(d); return d; };
async function pixels(d: PosterDoc) { const [w, h] = sizeOf(d), cv = await compose(d, w, h); return cv.getContext('2d')!.getImageData(0, 0, w, h).data; }
const differ = (a: Uint8ClampedArray, b: Uint8ClampedArray) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++; return n; };

describe('ligne de côte (moteur Fichier)', () => {
  test('le trait change la rive, le double trait davantage', async () => {
    const a = await pixels(base), b = await pixels(edit(d => { d.style.coast.width = 2; })), c = await pixels(edit(d => { d.style.coast = {width: 2, double: true}; }));
    const one = differ(a, b), two = differ(a, c);
    expect(one).toBeGreaterThan(200); expect(two).toBeGreaterThan(one);
  });
  test('eau en contour : la ligne de côte n\'y change rien', async () => {
    const a = await pixels(edit(d => { d.style.effects.waterOutline = true; }));
    const b = await pixels(edit(d => { d.style.effects.waterOutline = true; d.style.coast = {width: 2, double: true}; }));
    expect(differ(a, b)).toBe(0);
  });
});

describe('ligne de côte (style GPU)', () => {
  const ids = (d: PosterDoc) => { const r = lendDoc(d); try { return withScene({doc: d, ui: {}}, () => (buildStyle(1, 1, 1, d.places) as {layers: {id: string}[]}).layers.map(l => l.id)); } finally { r(); } };
  test('couches de la rive, au-dessus de l\'eau ; rien sans trait', () => {
    expect(ids(base).some(i => i.startsWith('coast'))).toBe(false);
    const one = ids(edit(d => { d.style.coast.width = 1; }));
    expect(one).toContain('coast'); expect(one).not.toContain('coast-outer');
    const two = ids(edit(d => { d.style.coast = {width: 1, double: true}; }));
    expect(two.indexOf('coast-outer')).toBeLessThan(two.indexOf('coast-gap'));
    expect(two.indexOf('coast-gap')).toBeLessThan(two.indexOf('water'));
    expect(two.indexOf('water')).toBeLessThan(two.indexOf('coast'));
  });
});
