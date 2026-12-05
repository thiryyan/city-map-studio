// Ordre des calques (#187, lot 9) : moteur Fichier, ordre d'origine identique au pixel près au rendu d'avant, bâtiments au-dessus des rues :
// plus de pixels à la teinte des bâtiments ; style GPU : couches regroupées dans l'ordre choisi, liées gardées ensemble. Oracles relatifs.
import {describe, expect, test} from 'vitest';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {lendDoc} from '../../src/core/doc/store.js';
import {buildStyle} from '../../src/map/engines.js';
import {withScene} from '../../src/core/scene.js';
import {compose, referenceDocs, sizeOf} from './support.js';

const base = new Map(referenceDocs()).get('gabarit-souvenir')!;
const edit = (f: (d: PosterDoc) => void): PosterDoc => { const d = JSON.parse(JSON.stringify(base)) as PosterDoc; f(d); return d; };
async function pixels(d: PosterDoc) { const [w, h] = sizeOf(d), cv = await compose(d, w, h); return cv.getContext('2d')!.getImageData(0, 0, w, h).data; }
const count = (px: Uint8ClampedArray, hex: string) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] === r && px[i + 1] === g && px[i + 2] === b) n++; return n; };

describe('ordre des calques (moteur Fichier)', () => {
  test('ordre d\'origine explicite : rendu inchangé ; bâtiments au-dessus des rues : la teinte des bâtiments gagne', async () => {
    const a = await pixels(base), same = await pixels(edit(d => { d.style.layerOrder = ['parks', 'water', 'buildings', 'rail', 'roads']; }));
    expect(a.every((x, i) => x === same[i])).toBe(true);
    const b = await pixels(edit(d => { d.style.layerOrder = ['parks', 'water', 'rail', 'roads', 'buildings']; }));
    expect(count(b, base.style.colors.building)).toBeGreaterThan(count(a, base.style.colors.building));
  });
  test('eau au-dessus de tout : moins de rues sur l\'eau', async () => {
    const a = await pixels(base), b = await pixels(edit(d => { d.style.layerOrder = ['parks', 'buildings', 'rail', 'roads', 'water']; }));
    expect(count(b, base.style.colors.water)).toBeGreaterThan(count(a, base.style.colors.water));
  });
});

describe('ordre des calques (style GPU)', () => {
  const ids = (d: PosterDoc) => { const r = lendDoc(d); try { return withScene({doc: d, ui: {}}, () => (buildStyle(1, 1, 1, d.places) as {layers: {id: string}[]}).layers.map(l => l.id)); } finally { r(); } };
  test('groupes dans l\'ordre choisi ; calques liés ensemble ; fond toujours dessous', () => {
    const d = edit(x => { x.style.layerOrder = ['roads', 'buildings', 'water', 'rail', 'parks']; x.style.layers.ferry = true; x.style.effects.shadows = true; });
    const L = ids(d), at = (id: string) => L.indexOf(id);
    expect(at('bg')).toBe(0);
    expect(at('road-minor')).toBeGreaterThan(0);
    expect(at('road-minor')).toBeLessThan(at('shadow-0-1'));
    expect(at('shadow-0-1')).toBeLessThan(at('building'));
    expect(at('building')).toBeLessThan(at('water'));
    expect(at('water')).toBeLessThan(at('ferry'));
    expect(at('ferry')).toBeLessThan(at('rail'));
    expect(at('rail')).toBeLessThan(at('park'));
    expect(ids(base).length).toBe(ids(edit(x => { x.style.layerOrder = ['roads', 'buildings', 'water', 'rail', 'parks']; })).length);
  });
});
