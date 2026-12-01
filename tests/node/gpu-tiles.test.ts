// Tuiles vectorielles figées du moteur GPU (#150) : tests/fixtures/tiles/ est reproduit à l'octet près par scripts/make-gpu-tiles.mjs
// (aucune dérive silencieuse : une tuile modifiée change les 10 références GPU de tests/browser/refs-gpu/).
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync} from 'node:fs';
import {describe, expect, test} from 'vitest';
// @ts-expect-error script Node sans types
import {EXTENT, Z, allTiles, features} from '../../scripts/make-gpu-tiles.mjs';

const root = new URL('../fixtures/tiles/', import.meta.url), osm = JSON.parse(readFileSync(new URL('../fixtures/osm.json', import.meta.url), 'utf8'));
const committed = (x: number, y: number) => new Uint8Array(readFileSync(new URL(`${Z}/${x}/${y}.pbf`, root)));
/** Lecture minimale d'une tuile MVT : [{name, features: nombre d'entités, extent}] */
function layersOf(b: Uint8Array) {
  const out: {name: string; features: number; extent: number}[] = []; let i = 0;
  const varint = () => { let r = 0, s = 1; for (;;) { const c = b[i++]; r += (c & 127) * s; if (c < 128) return r; s *= 128; } };
  const end = (len: number) => i + len;
  while (i < b.length) {
    const tag = varint(), len = varint(), stop = end(len); if (tag !== 26) { i = stop; continue; }   // champ 3, longueur déterminée : une couche
    const L = {name: '', features: 0, extent: 0};
    while (i < stop) {
      const t = varint(), f = t >> 3, w = t & 7;
      if (w === 0) { const v = varint(); if (f === 5) L.extent = v; } else { const n = varint(); if (f === 1) L.name = Buffer.from(b.slice(i, i + n)).toString(); if (f === 2) L.features++; i += n; }
    }
    out.push(L);
  }
  return out;
}

describe('tuiles figées du moteur GPU', () => {
  const tiles = allTiles(osm) as {x: number; y: number; data: Uint8Array}[];
  test('le script reproduit les tuiles versionnées à l\'octet près, sans tuile en trop ni en moins', () => {
    const files = readdirSync(new URL(`${Z}/`, root), {recursive: true, withFileTypes: true}).filter(d => d.isFile()).length;
    expect(files).toBe(tiles.length);
    for (const {x, y, data} of tiles) expect(Buffer.from(committed(x, y)).equals(Buffer.from(data)), `tuile ${Z}/${x}/${y}`).toBe(true);
  });
  test('empreinte des tuiles : toute modification est déclarée (mettre à jour ici avec les références GPU)', () => {
    const h = createHash('sha256'); for (const {data} of tiles) h.update(data);
    expect(h.digest('hex').slice(0, 16)).toBe('8c1eb922cb10c924');
  });
  test('schéma OpenMapTiles : les couches et classes lues par buildStyle sont présentes, étendue 4096', () => {
    const names = new Set(tiles.flatMap(t => layersOf(t.data).map(l => l.name)));
    for (const n of ['water', 'waterway', 'park', 'building', 'transportation']) expect(names, n).toContain(n);
    for (const t of tiles) for (const l of layersOf(t.data)) { expect(l.extent).toBe(EXTENT); expect(l.features).toBeGreaterThan(0); }
    const classes = new Set((features(osm) as {layer: string; props: {class?: string}}[]).filter(f => f.layer === 'transportation').map(f => f.props.class));
    for (const c of ['motorway', 'primary', 'secondary', 'tertiary', 'minor', 'path', 'rail']) expect(classes, c).toContain(c);
  });
  test('tronçons courts : les rues sont découpées comme dans de vraies tuiles (filtre « within » du quartier en relief)', () => {
    const roads = (features(osm) as {layer: string; rings: number[][][]}[]).filter(f => f.layer === 'transportation');
    expect(roads.length).toBeGreaterThan(100); expect(Math.max(...roads.map(r => r.rings[0].length))).toBeLessThanOrEqual(3);
  });
  test('toute la ville est couverte : 12 tuiles au zoom 14', () => expect(tiles).toHaveLength(12));
});
