// Journal d'emprises sur trois gabarits (lot 2 H2, #126) : positions attendues, sans image. Le journal est rempli pendant le dessin
// sans rien changer au rendu (les 57 affiches de référence restent identiques : references.test.ts).
import {describe, expect, test} from 'vitest';
import {composeInto} from '../../src/render/compose.js';
import {journalLayout, pickEntry} from '../../src/render/layout-journal.js';
import {geom} from '../../src/render/layout.js';
import {withScene} from '../../src/core/scene.js';
import type {JournalEntry} from '../../src/core/ui-state.js';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {osm, referenceDocs, setupFonts, sizeOf} from './support.js';
import {loadFonts} from '../../src/render/fonts.js';

async function journalOf(name: string): Promise<{doc: PosterDoc; W: number; H: number; entries: JournalEntry[]}> {
  const doc = referenceDocs().find(([n]) => n === name)![1], [W, H] = sizeOf(doc);
  await setupFonts();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const entries: JournalEntry[] = [];
  const {useLive} = await import('../../src/core/scene.js'); useLive(doc, {}); await loadFonts();
  const g = composeInto(cv.getContext('2d')!, {doc, W, H, maps: [], osm, engine: 'file', ui: {journal: entries}});
  withScene({doc, ui: {journal: entries}}, () => journalLayout(g)); void geom;
  return {doc, W, H, entries};
}
const by = (es: JournalEntry[], kind: string) => es.filter(e => e.kind === kind);

describe('journal d\'emprises', () => {
  test('gabarit Cadre : carte en haut, titre et lignes du bas sous la carte, repère dans la carte', async () => {
    const {W, H, entries} = await journalOf('gabarit-classic');
    const map = by(entries, 'map')[0], title = by(entries, 'title')[0], marker = by(entries, 'marker')[0];
    expect(map && title && marker).toBeTruthy();
    expect(title.bbox.y1).toBeGreaterThan(map.bbox.y2 - 1);   // le cartouche est sous la carte
    expect(marker.bbox.x1).toBeGreaterThanOrEqual(map.bbox.x1); expect(marker.bbox.x2).toBeLessThanOrEqual(map.bbox.x2);
    expect(marker.bbox.y1).toBeGreaterThanOrEqual(map.bbox.y1); expect(marker.bbox.y2).toBeLessThanOrEqual(map.bbox.y2);
    expect(Math.abs((title.bbox.x1 + title.bbox.x2) / 2 - W / 2)).toBeLessThan(W * 0.05);   // titre centré
    for (const e of entries) { expect(e.bbox.x2).toBeGreaterThanOrEqual(e.bbox.x1); expect(e.bbox.x1).toBeGreaterThanOrEqual(-1); expect(e.bbox.x2).toBeLessThanOrEqual(W + 1); expect(e.bbox.y2).toBeLessThanOrEqual(H + 1); expect(e.section).toMatch(/^(story|place|look)\./); }
  });
  test('gabarit Médaillon : carte ronde centrée, titre sous la carte', async () => {
    const {W, entries} = await journalOf('gabarit-medallion');
    const map = by(entries, 'map')[0], title = by(entries, 'title')[0];
    expect(Math.abs(map.bbox.x1 + map.bbox.x2 - W)).toBeLessThan(2);   // centrée
    expect(map.bbox.x2 - map.bbox.x1).toBeCloseTo(map.bbox.y2 - map.bbox.y1, -1);   // ronde : carré englobant
    expect(title.bbox.y1).toBeGreaterThan(map.bbox.y2 - 1);
  });
  test('gabarit Souvenir : ornements et plaque, éléments choisis du plus haut au plus bas', async () => {
    const {entries} = await journalOf('gabarit-souvenir');
    expect(by(entries, 'title').length).toBeGreaterThan(0); expect(by(entries, 'map').length).toBe(1);
    const t = by(entries, 'title')[0], cx = (t.bbox.x1 + t.bbox.x2) / 2, cy = (t.bbox.y1 + t.bbox.y2) / 2;
    expect(pickEntry(entries, cx, cy)?.kind).toBe('title');   // le titre l'emporte sur la carte ou la plaque sous lui
    const m = by(entries, 'marker')[0];
    expect(pickEntry(entries, (m.bbox.x1 + m.bbox.x2) / 2, (m.bbox.y1 + m.bbox.y2) / 2)?.kind).toBe('marker');
  });
});
