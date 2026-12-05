// Aquarelle (#187, lot 7) : sur l'affiche composée par le chemin de l'export, le lavis remplace l'aplat (moins de pixels à la teinte pleine
// de l'eau et des parcs, une gamme de teintes plus large : passes, auréole, grain) ; style GPU : lavis, auréole et grain, rendu réel
// sur tuiles figées accepté. Oracles relatifs, sans image de référence.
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
const colours = (px: Uint8ClampedArray) => { const s = new Set<number>(); for (let i = 0; i < px.length; i += 4) s.add((px[i]! << 16) | (px[i + 1]! << 8) | px[i + 2]!); return s.size; };

describe('aquarelle (moteur Fichier)', () => {
  test('le lavis remplace l\'aplat de l\'eau et des parcs, avec une gamme de teintes plus large', async () => {
    const c = base.style.colors, a = await pixels(base), b = await pixels(edit(d => { d.style.effects.watercolor = true; }));
    expect(count(b, c.water)).toBeLessThan(count(a, c.water) * 0.2);
    expect(count(b, c.park)).toBeLessThan(count(a, c.park) * 0.5 + 1);
    expect(colours(b)).toBeGreaterThan(colours(a) + 50);
  });
  test('eau en contour : l\'eau garde son contour, l\'aquarelle n\'y change rien', async () => {
    const a = await pixels(edit(d => { d.style.effects.waterOutline = true; d.style.layers.parks = false; }));
    const b = await pixels(edit(d => { d.style.effects.waterOutline = true; d.style.layers.parks = false; d.style.effects.watercolor = true; }));
    expect(a.every((x, i) => x === b[i])).toBe(true);
  });
});

describe('aquarelle (style GPU)', () => {
  const layers = (d: PosterDoc) => { const r = lendDoc(d); try { return withScene({doc: d, ui: {}}, () => (buildStyle(1, 1, 1, d.places) as {layers: {id: string; type: string; paint: Record<string, unknown>}[]}).layers); } finally { r(); } };
  test('lavis, auréole et grain pour l\'eau et les parcs ; rien sans l\'effet', () => {
    const ids = layers(edit(d => { d.style.effects.watercolor = true; })).map(l => l.id);
    for (const b of ['water', 'park', 'landcover']) for (const s of ['', '-wash', '-aura', '-grain']) expect(ids).toContain(b + s);
    expect(layers(base).some(l => /-(wash|aura|grain)$/.test(l.id))).toBe(false);
  });
  test('rendu réel sur tuiles figées : style accepté, grain dessiné', async () => {
    const {setupGpu} = await import('./gpu-support.js'), {renderMaplibreOffscreen} = await import('../../src/map/engines.js'), {useLive} = await import('../../src/core/scene.js');
    await setupGpu(); const N = 400;
    const render = async (d: PosterDoc) => { useLive(d, {}); const r = lendDoc(d); try { const {canvas} = await renderMaplibreOffscreen(N, N, d.places); return canvas.getContext('2d')!.getImageData(0, 0, N, N).data; } finally { r(); } };
    const a = await render(base), b = await render(edit(d => { d.style.effects.watercolor = true; }));
    expect(count(b, base.style.colors.water)).toBeLessThan(count(a, base.style.colors.water) * 0.3);
    expect(colours(b)).toBeGreaterThan(colours(a));
  }, 60_000);
});
