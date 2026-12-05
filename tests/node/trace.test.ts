// Hiérarchie du tracé (#187) : liste des voies tirée par les deux moteurs (src/render/trace.ts)
import {describe, expect, test} from 'vitest';
import {ROADS} from '../../src/content/config.js';
import {DENSITIES} from '../../src/content/enums.js';
import {DEFAULT_DOC} from '../../src/core/doc/schema.js';
import {parseDoc} from '../../src/core/doc/poster-doc.js';
import {capJoin, DENSITY_HIDES, ROAD_GROUP, tracedRoads} from '../../src/render/trace.js';

describe('hiérarchie du tracé', () => {
  test('valeurs par défaut : exactement les voies et largeurs d\'avant (aperçu et références inchangés)', () => {
    expect(tracedRoads(DEFAULT_DOC.style.trace)).toEqual(ROADS);
    expect(tracedRoads(undefined)).toEqual(ROADS);
    expect(capJoin(DEFAULT_DOC.style.trace.cap)).toEqual({cap: 'round', join: 'round'});
  });
  test('chaque classe de voie a une famille, chaque densité une liste', () => {
    for (const [cls] of ROADS) expect(ROAD_GROUP[cls], cls).toBeDefined();
    for (const d of DENSITIES) expect(DENSITY_HIDES[d], d).toBeDefined();
  });
  test('le facteur d\'une famille ne touche que ses classes', () => {
    const w = Object.fromEntries(tracedRoads({major: 2, minor: 1, path: 0.5}).map(([c, x]) => [c, x]));
    const base = Object.fromEntries(ROADS.map(([c, x]) => [c, x]));
    expect(w.primary).toBeCloseTo(base.primary! * 2); expect(w.motorway).toBeCloseTo(base.motorway! * 2);
    expect(w.minor).toBeCloseTo(base.minor!); expect(w.tertiary).toBeCloseTo(base.tertiary!);
    expect(w.path).toBeCloseTo(base.path! * 0.5);
  });
  test('densité : chaque palier retire au moins les voies du précédent, les grands axes restent', () => {
    let prev: string[] = ROADS.map(([c]) => c);
    for (const d of DENSITIES) {
      const kept = tracedRoads({density: d}).map(([c]) => c);
      expect(kept.every(c => prev.includes(c)), d).toBe(true);
      for (const c of ['primary', 'secondary', 'trunk', 'motorway']) expect(kept, d).toContain(c);
      prev = kept;
    }
    expect(tracedRoads({density: 'essential'}).map(([c]) => c)).not.toContain('minor');
  });
  test('bout du trait : carré et net ont leur jonction', () => {
    expect(capJoin('square')).toEqual({cap: 'square', join: 'miter'});
    expect(capJoin('butt')).toEqual({cap: 'butt', join: 'bevel'});
  });
  test('schéma : valeurs hors bornes ou inconnues corrigées, champ absent complété', () => {
    const d = parseDoc({schemaVersion: 2, style: {trace: {major: 9, minor: 0.5, density: 'nope', cap: 'square'}}} as never);
    expect(d.style.trace.minor).toBe(0.5); expect(d.style.trace.cap).toBe('square');
    expect(d.style.trace.major).toBe(1); expect(d.style.trace.density).toBe('full');
    expect(parseDoc({schemaVersion: 2} as never).style.trace).toEqual(DEFAULT_DOC.style.trace);
  });
});
