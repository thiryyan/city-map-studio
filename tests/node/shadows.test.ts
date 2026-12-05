// Ombres portées des bâtiments (#187, lot 5) : hauteur lue des balises OSM, tranches, vecteur de l'ombre (mètres → pixels, direction),
// libellé de la direction, conflit avec le calque Bâtiments masqué, défauts sans effet.
import {describe, expect, test} from 'vitest';
import {conflicts} from '../../src/core/conflicts.js';
import {DEFAULT_DOC} from '../../src/core/doc/schema.js';
import {parseDoc} from '../../src/core/doc/poster-doc.js';
import {bucketOf, DEFAULT_HEIGHT, heightOf, metersToPx, SHADOW_BUCKETS, shadowDirText, shadowVector} from '../../src/render/shadows.js';

describe('ombres portées', () => {
  test('par défaut : effet coupé, ombre vers le sud-est, longueur × 1 ; un document d\'avant se relit sans migration', () => {
    expect(DEFAULT_DOC.style.effects.shadows).toBe(false); expect(DEFAULT_DOC.style.shadow).toEqual({dir: 135, length: 1});
    const old = JSON.parse(JSON.stringify(DEFAULT_DOC)); old.schemaVersion = 2; delete old.style.shadow; delete old.style.effects.shadows;
    const d = parseDoc(old); expect(d.style.shadow).toEqual({dir: 135, length: 1}); expect(d.style.effects.shadows).toBe(false);
  });
  test('hauteur : height, sinon étages × 3 m, sinon valeur par défaut', () => {
    expect(heightOf({height: '24'})).toBe(24); expect(heightOf({height: '12 m'})).toBe(12);
    expect(heightOf({'building:levels': '5'})).toBe(15); expect(heightOf({height: 'haut', 'building:levels': '2'})).toBe(6);
    expect(heightOf({})).toBe(DEFAULT_HEIGHT);
  });
  test('tranches contiguës, de 0 à l\'infini ; chaque hauteur dans une seule', () => {
    for (let i = 1; i < SHADOW_BUCKETS.length; i++) expect(SHADOW_BUCKETS[i]![0]).toBe(SHADOW_BUCKETS[i - 1]![1]);
    expect(SHADOW_BUCKETS[0]![0]).toBe(0); expect(SHADOW_BUCKETS.at(-1)![1]).toBe(Infinity);
    for (const h of [0, 3, 6.9, 7, 30, 500]) { const b = bucketOf(h); expect(b).toBeGreaterThanOrEqual(0); const [lo, hi] = SHADOW_BUCKETS[b]!; expect(h >= lo && h < hi).toBe(true); }
  });
  test('vecteur : longueur = hauteur × longueur réglée en pixels ; 0° vers le haut, 90° vers la droite, 135° vers le bas à droite', () => {
    const S = 512 * 2 ** 16, lat = 47.6, px = metersToPx(20, S, lat);
    expect(px).toBeCloseTo(20 * S / (40075016.686 * Math.cos(lat * Math.PI / 180)), 9);
    const n = shadowVector(10, 0, 2, S, lat); expect(n.dx).toBeCloseTo(0, 9); expect(n.dy).toBeCloseTo(-px, 9);
    const e = shadowVector(20, 90, 1, S, lat); expect(e.dx).toBeCloseTo(px, 9); expect(e.dy).toBeCloseTo(0, 9);
    const se = shadowVector(20, 135, 1, S, lat); expect(se.dx).toBeGreaterThan(0); expect(se.dy).toBeGreaterThan(0); expect(Math.hypot(se.dx, se.dy)).toBeCloseTo(px, 9);
  });
  test('libellé de la direction : point cardinal le plus proche', () => {
    expect(shadowDirText(0)).toBe('vers le nord'); expect(shadowDirText(135)).toBe('vers le sud-est'); expect(shadowDirText(270)).toBe("vers l'ouest"); expect(shadowDirText(350)).toBe('vers le nord');
  });
  test('conflit : sans effet si le calque Bâtiments est masqué', () => {
    const style = {...DEFAULT_DOC.style, effects: {...DEFAULT_DOC.style.effects, shadows: true}, layers: {...DEFAULT_DOC.style.layers, buildings: false}};
    expect(conflicts({kind: 'map', style} as never).map(c => c.id)).toContain('look.effects.shadows');
    expect(conflicts({kind: 'map', style: {...style, layers: DEFAULT_DOC.style.layers}} as never).map(c => c.id)).not.toContain('look.effects.shadows');
  });
});
