// Noms sur la carte (#187, lot 11) : coupés par défaut ; lecture des noms OSM (moteur Fichier) et des tuiles (moteur GPU) sous une forme
// commune ; chevauchement de boîtes tournées.
import {describe, expect, test} from 'vitest';
import {DEFAULT_DOC} from '../../src/core/doc/schema.js';
import {labelsFromOsm, labelsFromTiles, overlap} from '../../src/render/map-labels.js';

const line = (tags: Record<string, string>) => ({type: 'way', tags, geometry: [{lat: 47.5, lon: 1.3}, {lat: 47.5, lon: 1.31}]});
describe('noms sur la carte', () => {
  test('coupés par défaut', () => expect(DEFAULT_DOC.style.mapLabels).toEqual({quarters: false, water: false, streets: false, size: 1}));
  test('données OSM : lieux, eau, rues ; nom français préféré ; rangs', () => {
    const l = labelsFromOsm([
      {type: 'node', lat: 47.5, lon: 1.3, tags: {place: 'suburb', name: 'Vienne'}},
      {type: 'node', lat: 47.5, lon: 1.3, tags: {place: 'city', name: 'Blois'}},
      {type: 'node', lat: 47.5, lon: 1.3, tags: {place: 'country', name: 'France'}},   // classe non retenue
      line({waterway: 'river', name: 'Loire', 'name:fr': 'La Loire'}),
      line({highway: 'primary', name: 'Avenue Jean-Laigret'}), line({highway: 'residential', name: 'Rue Beauvoir'}),
      line({highway: 'footway', name: 'Sentier'}), line({highway: 'primary'}),   // chemin piéton, rue sans nom : rien
      {type: 'relation', tags: {natural: 'water', name: 'Étang'}, geometry: [{lat: 0, lon: 0}, {lat: 0, lon: 2}, {lat: 2, lon: 2}, {lat: 2, lon: 0}]},
    ]);
    expect(l.map(x => [x.k, x.name, x.rank])).toEqual([['place', 'Vienne', 1], ['place', 'Blois', 0], ['water', 'La Loire', 0],
      ['street', 'Avenue Jean-Laigret', 0], ['street', 'Rue Beauvoir', 1], ['water', 'Étang', 1]]);
    expect(l.at(-1)!.pts).toEqual([[1, 1]]);   // plan d'eau : au centre
  });
  test('tuiles : couches place, water_name, transportation_name ; doublons d\'une tuile à l\'autre écartés', () => {
    const F = {
      place: [{geometry: {type: 'Point', coordinates: [1.3, 47.5]}, properties: {class: 'suburb', name: 'Vienne', 'name:fr': 'Vienne'}},
        {geometry: {type: 'Point', coordinates: [1.3, 47.5]}, properties: {class: 'suburb', name: 'Vienne'}},
        {geometry: {type: 'Point', coordinates: [1, 47]}, properties: {class: 'state', name: 'Centre'}}],
      water_name: [{geometry: {type: 'LineString', coordinates: [[1.3, 47.5], [1.31, 47.5]]}, properties: {name: 'Loire', 'name:latin': 'La Loire'}}],
      transportation_name: [{geometry: {type: 'MultiLineString', coordinates: [[[1.3, 47.5], [1.31, 47.5]], [[1.32, 47.5], [1.33, 47.5]]]}, properties: {class: 'secondary', name: 'Rue du Commerce'}},
        {geometry: {type: 'LineString', coordinates: [[1.3, 47.5], [1.31, 47.5]]}, properties: {class: 'path', name: 'Sentier'}}],
    } as Record<string, unknown[]>;
    const l = labelsFromTiles({querySourceFeatures: (_s, o) => F[o.sourceLayer] as never});
    expect(l.map(x => [x.k, x.name, x.rank, x.pts.length])).toEqual([['place', 'Vienne', 1, 1], ['water', 'La Loire', 0, 2], ['street', 'Rue du Commerce', 0, 2], ['street', 'Rue du Commerce', 0, 2]]);
    expect(labelsFromTiles({querySourceFeatures: () => { throw new Error('style absent'); }})).toEqual([]);
  });
  test('chevauchement de boîtes tournées', () => {
    const b = (x: number, y: number, a = 0) => ({x, y, w: 10, h: 2, a});
    expect(overlap(b(0, 0), b(5, 0))).toBe(true); expect(overlap(b(0, 0), b(11, 0))).toBe(false);
    expect(overlap(b(0, 0), b(0, 3))).toBe(false); expect(overlap(b(0, 0, Math.PI / 2), b(0, 4, Math.PI / 2))).toBe(true);
    expect(overlap(b(0, 0), b(0, 4.5, Math.PI / 2))).toBe(true); expect(overlap(b(0, 0), b(0, 6.5, Math.PI / 2))).toBe(false);
  });
});
