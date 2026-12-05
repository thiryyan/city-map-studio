// Ville la nuit (#187, lot 16) : la carte passe à la palette de nuit, rues allumées selon leur classe (sodium vif pour les grands axes,
// plus doux pour les rues de quartier), lueur des réverbères ; papier et textes de l'affiche inchangés ; style GPU : mêmes couleurs, couches
// de lueur. Oracles relatifs.
import {describe, expect, test} from 'vitest';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {lendDoc} from '../../src/core/doc/store.js';
import {withScene} from '../../src/core/scene.js';
import {buildStyle} from '../../src/map/engines.js';
import {geom} from '../../src/render/layout.js';
import {CITY_NIGHT} from '../../src/render/night-city.js';
import {compose, referenceDocs, sizeOf} from './support.js';

const base = new Map(referenceDocs()).get('gabarit-souvenir')!;
const edit = (f: (d: PosterDoc) => void): PosterDoc => { const d = JSON.parse(JSON.stringify(base)) as PosterDoc; d.style.texture = 'none'; f(d); return d; };
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const near = (p: Uint8ClampedArray, i: number, h: string, t: number) => rgb(h).every((v, k) => Math.abs(p[i + k]! - v) <= t);

describe('ville la nuit (moteur Fichier)', () => {
  test('fond de nuit, rues en lumière de sodium des deux classes ; hors de la carte, affiche inchangée', async () => {
    const off = edit(() => {}), on = edit(d => { d.style.effects.night = true; }), [w, h] = sizeOf(on);
    const a = (await compose(off, w, h)).getContext('2d')!.getImageData(0, 0, w, h).data, b = (await compose(on, w, h)).getContext('2d')!.getImageData(0, 0, w, h).data;
    const r = withScene({doc: on, ui: {}}, () => geom(on, w, h)).places[0]!.rect;
    let land = 0, major = 0, minor = 0, n = 0, out = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, inside = x > r.x + 2 && x < r.x + r.w - 2 && y > r.y + 2 && y < r.y + r.h - 2;
      if (!inside) { if (x < r.x - 2 || x > r.x + r.w + 2 || y < r.y - 2 || y > r.y + r.h + 2) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) out++; continue; }
      n++; if (near(b, i, CITY_NIGHT.land, 6)) land++; if (near(b, i, CITY_NIGHT.roadMajor, 24)) major++; if (near(b, i, CITY_NIGHT.roadMinor, 24)) minor++; }
    expect(land / n).toBeGreaterThan(0.3);   // la terre est de nuit
    expect(major).toBeGreaterThan(50); expect(minor).toBeGreaterThan(50);   // deux éclairages, selon la classe
    expect(out).toBe(0);   // papier et textes : le thème
  });
});

describe('ville la nuit (moteur GPU, style)', () => {
  test('mêmes couleurs de nuit et lueur des réverbères ; sans l\'effet, rien', () => {
    const layers = (d: PosterDoc) => { const r = lendDoc(d); try { return withScene({doc: d, ui: {}}, () => (buildStyle(1, 1, 1, d.places) as {layers: {id: string; paint: Record<string, unknown>}[]}).layers); } finally { r(); } };
    const on = layers(edit(d => { d.style.effects.night = true; })), off = layers(edit(() => {}));
    expect(on.find(l => l.id === 'bg')!.paint['background-color']).toBe(CITY_NIGHT.land);
    expect(on.some(l => l.id.startsWith('glow-'))).toBe(true); expect(off.some(l => l.id.startsWith('glow-'))).toBe(false);
    const colors = JSON.stringify(on.filter(l => l.id.startsWith('road')).map(l => l.paint['line-color']));
    expect(colors).toContain(CITY_NIGHT.roadMajor); expect(colors).toContain(CITY_NIGHT.roadMinor);
  });
});
