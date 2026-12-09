// Cartes hors ligne (#203) : calcul des tuiles, archive PMTiles (écriture / lecture), conversion des tuiles OpenMapTiles en GeoJSON relu par le moteur Fichier,
// téléchargement (reprise, annulation, refus), stockage (repli en mémoire) et fenêtres de lecture.
import {beforeEach, describe, expect, test} from 'vitest';
import {bboxContains, bboxKm, clampBbox, countTiles, estimatePack, expandBbox, lonToX, MAX_TILES, sizeText, tileRange, tilesOf, validBbox, type Bbox} from '../../src/core/offline/tiles.js';
import {decodeDirectory, decodeHeader, encodeDirectory, encodeHeader, gzip, gunzip, PmReader, tileIdToZxy, writePmtiles, zxyToTileId, type PmEntry} from '../../src/core/offline/pmtiles.js';
import {cleanGeometry, collector, hash53, MAP_KEY, parseMapMeta, tagsOf, type RawFeature} from '../../src/core/offline/omt-geojson.js';
import {geojsonToElements} from '../../src/core/offline/geojson-import.js';
import {forgetPartial, hasPartial, downloadPack, PackError, tileTemplate} from '../../src/core/offline/pack-download.js';
import {MAX_WIN, windowCount, windows} from '../../src/core/offline/windows.js';
import {getBlob, getMap, listMaps, putMap, removeMap, renameMap, sweep, type MapRecord} from '../../src/storage/offline-maps.js';
import {labelsFromOsm} from '../../src/render/map-labels.js';
import {OFM_URL} from '../../src/content/config.js';

const BLOIS: Bbox = {w: 1.31, s: 47.57, e: 1.35, n: 47.60};

describe('tuiles d\'une zone', () => {
  test('numéros de tuiles : cas connus', () => {
    expect(lonToX(0, 1)).toBe(1); expect(lonToX(-180, 5)).toBe(0);
    expect(tileRange({w: -10, s: -10, e: 10, n: 10}, 1)).toEqual({x0: 0, x1: 1, y0: 0, y1: 1});
    expect(tileRange(BLOIS, 14)).toEqual({x0: 8251, x1: 8253, y0: 5722, y1: 5724});   // calculé indépendamment (formule de Mercator Web)
  });
  test('compte, énumération et estimation concordent ; le monde est borné', () => {
    expect([...tilesOf(BLOIS, 10, 14)].length).toBe(countTiles(BLOIS, 10, 14));
    const first = [...tilesOf(BLOIS, 10, 14)][0]!; expect(first.z).toBe(10);   // les grandes vues d'abord
    expect(estimatePack(BLOIS).level).toBe('ok');
    expect(estimatePack({w: 0, s: 40, e: 8, n: 48}).level).toBe('refuse');
    const big = estimatePack({w: 1, s: 47, e: 1.6, n: 47.4}); expect(['warn', 'ok', 'refuse']).toContain(big.level);
    expect(countTiles({w: -180, s: -85, e: 180, n: 85}, 14, 14)).toBeGreaterThan(MAX_TILES);
  });
  test('zones : validité, bornes, marge, dimensions, inclusion', () => {
    expect(validBbox(BLOIS)).toBe(true); expect(validBbox({w: 2, s: 0, e: 1, n: 1})).toBe(false); expect(validBbox({w: NaN, s: 0, e: 1, n: 1})).toBe(false); expect(validBbox(null)).toBe(false);
    expect(clampBbox({w: -200, s: -90, e: 200, n: 90})).toEqual({w: -180, s: -85.0511287798066, e: 180, n: 85.0511287798066});
    expect(clampBbox({w: 5, s: 5, e: 5, n: 6})).toBeNull();
    const e = expandBbox(BLOIS, 0.5); expect(bboxContains(e, BLOIS)).toBe(true); expect(e.e - e.w).toBeCloseTo((BLOIS.e - BLOIS.w) * 2, 6);
    const km = bboxKm(BLOIS); expect(km.w).toBeGreaterThan(2); expect(km.w).toBeLessThan(4); expect(km.h).toBeCloseTo(3.34, 1);
    expect(sizeText(512)).toBe('1 Ko'); expect(sizeText(5 * 1024 * 1024)).toMatch(/^5 Mo$/); expect(sizeText(3 * 1024 ** 3)).toMatch(/Go$/);
  });
});

describe('PMTiles', () => {
  test('identifiants de tuiles de la spécification (courbe de Hilbert)', () => {
    expect([[0, 0, 0], [1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0], [2, 0, 0]].map(([z, x, y]) => zxyToTileId(z!, x!, y!))).toEqual([0, 1, 2, 3, 4, 5]);
    for (const id of [0, 1, 4, 5, 20, 21, 100, 5461, 22000, 1_000_000, 358_000_000]) { const [z, x, y] = tileIdToZxy(id); expect(zxyToTileId(z, x, y)).toBe(id); }
    expect(() => zxyToTileId(1, 2, 0)).toThrow(); expect(() => zxyToTileId(30, 0, 0)).toThrow();
  });
  test('annuaire : codage et décodage (offsets contigus, longueurs, runs)', () => {
    const es: PmEntry[] = [{tileId: 3, offset: 0, length: 100, runLength: 1}, {tileId: 9, offset: 100, length: 50, runLength: 1}, {tileId: 40, offset: 500, length: 7, runLength: 2}, {tileId: 60, offset: 507, length: 1, runLength: 0}];
    expect(decodeDirectory(encodeDirectory(es))).toEqual(es);
    expect(() => decodeDirectory(new Uint8Array([5, 1]))).toThrow();
  });
  test('en-tête : aller-retour ; magie et version vérifiées', () => {
    const h = {rootOffset: 127, rootLength: 40, metaOffset: 167, metaLength: 12, leafOffset: 179, leafLength: 0, dataOffset: 179, dataLength: 999, tiles: 5, entries: 5, contents: 5, clustered: true,
      internalCompression: 2, tileCompression: 2, tileType: 1, minZoom: 10, maxZoom: 14, minLon: 1.31, minLat: 47.57, maxLon: 1.35, maxLat: 47.6, centerZoom: 14, centerLon: 1.33, centerLat: 47.585};
    const d = decodeHeader(encodeHeader(h)); expect(d).toMatchObject({...h, minLon: expect.closeTo(1.31, 6), maxLat: expect.closeTo(47.6, 6)});
    const bad = encodeHeader(h); bad[0] = 0x58; expect(() => decodeHeader(bad)).toThrow('PMTiles');
    const v2 = encodeHeader(h); v2[7] = 2; expect(() => decodeHeader(v2)).toThrow('version 2');
  });
  const make = async (tiles: {z: number; x: number; y: number}[]) => {
    const data = await Promise.all(tiles.map(async t => ({...t, data: new Blob([await gzip(new TextEncoder().encode(`tuile ${t.z}/${t.x}/${t.y}`))])})));
    return writePmtiles(data, {minZoom: 10, maxZoom: 14, bbox: BLOIS, metadata: {name: 'Essai'}});
  };
  test('archive : écriture puis lecture de chaque tuile, tuile absente, métadonnées, limites', async () => {
    const tiles = [...tilesOf(BLOIS, 10, 14)], {blob, count} = await make(tiles);
    expect(count).toBe(tiles.length);
    const r = await PmReader.open(blob);
    expect(r.header).toMatchObject({minZoom: 10, maxZoom: 14, tileType: 1, tiles: tiles.length});
    expect(r.bounds.w).toBeCloseTo(BLOIS.w, 6);
    expect((await r.metadata()).name).toBe('Essai');
    for (const t of tiles) expect(new TextDecoder().decode((await r.getTile(t.z, t.x, t.y))!)).toBe(`tuile ${t.z}/${t.x}/${t.y}`);
    expect(await r.getTile(14, 0, 0)).toBeNull(); expect(await r.getTile(9, 0, 0)).toBeNull(); expect(await r.getTile(15, 0, 0)).toBeNull();
  });
  test('grandes archives : annuaires de feuilles', async () => {
    // 20 000 tuiles du zoom 14 tirées au hasard (graine fixe) : annuaire trop gros pour l'annuaire racine seul ; une seule tuile partagée suffit à l'essai
    let seed = 12345; const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32, seen = new Set<string>(), tiles: {z: number; x: number; y: number}[] = [];
    while (tiles.length < 20000) { const x = Math.floor(rnd() * 16384), y = Math.floor(rnd() * 16384); if (!seen.has(x + ',' + y)) { seen.add(x + ',' + y); tiles.push({z: 14, x, y}); } }
    const shared = new Blob([await gzip(new TextEncoder().encode('tuile partagée'))]);
    const {blob} = await writePmtiles(tiles.map(t => ({...t, data: shared})), {minZoom: 14, maxZoom: 14, bbox: BLOIS}), r = await PmReader.open(blob);
    expect(r.header.leafLength).toBeGreaterThan(0); expect(r.header.rootLength).toBeLessThan(16384 - 127);
    for (const t of [tiles[0]!, tiles[9999]!, tiles.at(-1)!]) expect(new TextDecoder().decode((await r.getTile(t.z, t.x, t.y))!)).toBe('tuile partagée');
    let miss = 0; for (let x = 0; x < 16384 && miss < 3; x++) if (!seen.has(x + ',0')) { expect(await r.getTile(14, x, 0)).toBeNull(); miss++; }
    expect(miss).toBe(3);
  });
  test('fichiers refusés : pas une archive, tronquée, tuiles en double', async () => {
    await expect(PmReader.open(new Blob(['pas du tout une archive PMTiles, loin de là'.repeat(10)]))).rejects.toThrow('PMTiles');
    const {blob} = await make([{z: 12, x: 1, y: 1}]);
    await expect(PmReader.open(blob.slice(0, 140))).rejects.toThrow('tronquée');
    await expect(make([{z: 12, x: 1, y: 1}, {z: 12, x: 1, y: 1}])).rejects.toThrow('double');
    expect(new TextDecoder().decode(await gunzip(await gzip(new TextEncoder().encode('aller-retour'))))).toBe('aller-retour');
  });
});

const feat = (layer: string, type: string, coordinates: unknown, properties: Record<string, unknown> = {}): RawFeature => ({layer, geometry: {type, coordinates}, properties});
const sq = (x: number, y: number, d = 0.001) => [[[x, y], [x + d, y], [x + d, y + d], [x, y + d], [x, y]]];
describe('tuiles OpenMapTiles → GeoJSON', () => {
  test('étiquettes de type OSM par couche', () => {
    expect(tagsOf('water', {class: 'lake', name: 'Étang'})).toEqual({natural: 'water', name: 'Étang', omt_layer: 'water', omt_class: 'lake'});
    expect(tagsOf('water', {class: 'river', intermittent: 1})).toBeNull();
    expect(tagsOf('waterway', {class: 'river', name: 'Loire', 'name:fr': 'La Loire'})).toMatchObject({waterway: 'river', name: 'La Loire'});
    expect(tagsOf('waterway', {class: 'drain'})).toBeNull();
    expect(tagsOf('landcover', {class: 'wood'})).toMatchObject({natural: 'wood'}); expect(tagsOf('landcover', {class: 'sand'})).toBeNull();
    expect(tagsOf('park', {})).toMatchObject({leisure: 'park'});
    expect(tagsOf('building', {render_height: 12.34})).toMatchObject({building: 'yes', height: '12.3'}); expect(tagsOf('building', {})!.height).toBeUndefined();
    expect(tagsOf('transportation', {class: 'minor', brunnel: 'bridge'})).toMatchObject({highway: 'residential', bridge: 'yes'});
    expect(tagsOf('transportation', {class: 'minor', brunnel: 'tunnel'})).toMatchObject({tunnel: 'yes'});
    expect(tagsOf('transportation', {class: 'rail'})).toMatchObject({railway: 'rail'});
    expect(tagsOf('transportation', {class: 'transit', subclass: 'tram'})).toMatchObject({railway: 'tram'}); expect(tagsOf('transportation', {class: 'transit', subclass: 'x'})).toMatchObject({railway: 'subway'});
    expect(tagsOf('transportation', {class: 'ferry'})).toMatchObject({route: 'ferry'}); expect(tagsOf('transportation', {class: 'raceway'})).toBeNull();
    expect(tagsOf('transportation_name', {class: 'primary', name: 'Avenue'})).toMatchObject({highway: 'primary', name: 'Avenue'}); expect(tagsOf('transportation_name', {class: 'primary'})).toBeNull();
    expect(tagsOf('place', {class: 'suburb', name: 'Vienne'})).toMatchObject({place: 'suburb'}); expect(tagsOf('place', {class: 'country', name: 'France'})).toBeNull();
    expect(tagsOf('water_name', {name: 'Loire'})).toMatchObject({natural: 'water'});
  });
  test('géométrie : arrondi, points doublons, anneaux fermés, parties dégénérées', () => {
    expect(cleanGeometry({type: 'LineString', coordinates: [[1.1234567891, 47.1], [1.1234567899, 47.1], [1.2, 47.2]]})).toEqual({type: 'LineString', coordinates: [[1.123457, 47.1], [1.2, 47.2]]});
    expect(cleanGeometry({type: 'LineString', coordinates: [[1, 1], [1, 1]]})).toBeNull();
    expect(cleanGeometry({type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1]]]})).toMatchObject({coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]]});   // anneau refermé
    expect(cleanGeometry({type: 'MultiLineString', coordinates: [[[0, 0], [1, 1]], [[2, 2], [2, 2]]]})!.type).toBe('LineString');
    expect(cleanGeometry({type: 'Point', coordinates: [1.0000004, 2]})).toEqual({type: 'Point', coordinates: [1, 2]});
    expect(cleanGeometry({type: 'GeometryCollection', coordinates: []})).toBeNull();
    expect(hash53('a')).not.toBe(hash53('b')); expect(hash53('même')).toBe(hash53('même'));
  });
  test('collecte : zone, doublons de tuiles, couches ignorées ; métadonnées relues', async () => {
    const col = collector(BLOIS), inside = sq(1.32, 47.58), outside = sq(5, 5);
    const fs = [feat('building', 'Polygon', inside, {render_height: 9}), feat('building', 'Polygon', inside, {render_height: 9}),   // doublon (deux tuiles)
      feat('building', 'Polygon', outside), feat('poi', 'Point', [1.32, 47.58], {class: 'x'}), feat('waterway', 'LineString', [[1.3, 47.58], [1.34, 47.58]], {class: 'river', name: 'Loire'}),
      feat('place', 'Point', [1.33, 47.58], {class: 'city', name: 'Blois'}), feat('transportation', 'Polygon', inside, {class: 'minor'})];
    col.add(fs.slice(0, 4)); col.add(fs.slice(4));
    expect(col.count()).toBe(3); expect(col.counts()).toEqual({building: 1, waterway: 1, place: 1});
    const blob = col.finish({name: 'Blois', savedAt: '2026-12-09T10:00:00.000Z', zoom: 14, source: 's', attribution: 'a', license: 'l', app: 'City Map Studio 2.5.0', note: 'n'});
    const gj = JSON.parse(await blob.text());
    expect(gj.type).toBe('FeatureCollection'); expect(gj.features).toHaveLength(3);
    const meta = parseMapMeta(gj)!; expect(meta).toMatchObject({name: 'Blois', bbox: [BLOIS.w, BLOIS.s, BLOIS.e, BLOIS.n], counts: {building: 1, waterway: 1, place: 1}});
    expect(parseMapMeta({[MAP_KEY]: {...gj[MAP_KEY], version: 99}})).toBeNull(); expect(parseMapMeta({[MAP_KEY]: {...gj[MAP_KEY], bbox: [1, 1, 0, 0]}})).toBeNull(); expect(parseMapMeta({})).toBeNull(); expect(parseMapMeta(null)).toBeNull();
  });
  test('aller-retour : le GeoJSON se relit en éléments OSM, avec noms et sans doublon de rue', async () => {
    const col = collector(BLOIS);
    col.add([feat('transportation', 'LineString', [[1.31, 47.58], [1.34, 47.58]], {class: 'primary'}), feat('transportation_name', 'LineString', [[1.31, 47.58], [1.34, 47.58]], {class: 'primary', name: 'Avenue Jean-Laigret'}),
      feat('water', 'Polygon', sq(1.32, 47.575), {class: 'lake'}), feat('place', 'Point', [1.33, 47.585], {class: 'suburb', name: 'Vienne'}), feat('water_name', 'Point', [1.325, 47.575], {name: 'Étang'}),
      feat('building', 'MultiPolygon', [sq(1.33, 47.59), sq(1.335, 47.59)], {render_height: 5})]);
    const gj = JSON.parse(await col.finish({name: 'x', savedAt: '', zoom: 14, source: '', attribution: '', license: '', app: '', note: ''}).text());
    const els = geojsonToElements(gj);
    expect(els.filter(e => e.type === 'node').map(e => e.tags.name).sort()).toEqual(['Vienne', 'Étang']);
    const names = els.find(e => e.tags.omt_layer === 'transportation_name')!; expect(names.tags.area).toBe('yes'); expect(names.tags.highway).toBe('primary');
    expect(els.find(e => e.tags.omt_layer === 'transportation')!.tags.area).toBeUndefined();
    const labels = labelsFromOsm(els).map(l => [l.k, l.name]); expect(labels).toEqual(expect.arrayContaining([['place', 'Vienne'], ['water', 'Étang'], ['street', 'Avenue Jean-Laigret']]));
    expect(els.filter(e => e.type === 'relation')).toHaveLength(1);   // MultiPolygon de deux îlots
    expect(geojsonToElements({type: 'Feature', geometry: {type: 'Point', coordinates: [1, 2]}, properties: {tags: {place: 'city', name: 'A'}}})[0]).toMatchObject({type: 'node', lat: 2, lon: 1, tags: {place: 'city'}});
    expect(geojsonToElements({type: 'Nothing'})).toEqual([]);
  });
});

describe('fenêtres de lecture', () => {
  test('une petite zone tient dans une fenêtre ; une grande est refusée', () => {
    expect(windows(BLOIS)).toHaveLength(1); expect(windowCount(BLOIS)).toBe(1);
    const w = windows(BLOIS)[0]!; expect(w.lat).toBeCloseTo(47.585, 2); expect(w.lon).toBeCloseTo(1.33, 2); expect(w.w).toBeGreaterThan(64);
    const mid = {w: 1.2, s: 47.5, e: 1.5, n: 47.7}, n = windows(mid).length; expect(n).toBeGreaterThan(1); expect(n).toBeLessThanOrEqual(MAX_WIN);
    expect(windowCount({w: 0, s: 40, e: 5, n: 45})).toBe(0);
  });
});

describe('téléchargement des tuiles', () => {
  beforeEach(() => forgetPartial());
  const TPL = 'https://tiles.openfreemap.org/planet/20260101_001001_pt/{z}/{x}/{y}.pbf';
  const tinyZone: Bbox = {w: 1.3300, s: 47.5850, e: 1.3302, n: 47.5852};
  type Log = {tiles: string[]; json: number};
  const server = (o: {tpl?: string; missing?: (u: string) => boolean; fail?: (u: string, n: number) => number | null} = {}) => {
    const log: Log = {tiles: [], json: 0}, tries = new Map<string, number>();
    const f = (async (url: string, init?: {signal?: AbortSignal}) => {
      if (init?.signal?.aborted) throw new DOMException('annulé', 'AbortError');
      if (url === OFM_URL) { log.json++; return new Response(JSON.stringify({tiles: [o.tpl ?? TPL], maxzoom: 14}), {status: 200}); }
      const n = (tries.get(url) ?? 0) + 1; tries.set(url, n); const bad = o.fail?.(url, n); if (bad) return new Response('', {status: bad, headers: {'retry-after': '0'}});
      if (o.missing?.(url)) return new Response('', {status: 404});
      log.tiles.push(url); return new Response(new TextEncoder().encode('MVT ' + url));
    }) as unknown as typeof fetch;
    return {f, log};
  };
  const run = (f: typeof fetch, zone = tinyZone, signal = new AbortController().signal, progress: number[] = []) => downloadPack(zone, {name: 'Essai', signal, f, backoff: 0, onProgress: p => progress.push(p.done)});
  test('télécharge chaque tuile (zooms 10 à 14), assemble une archive lisible, progression croissante', async () => {
    const {f, log} = server(), prog: number[] = [], r = await run(f, tinyZone, undefined, prog);
    expect(r.count).toBe(5); expect(log.tiles).toHaveLength(5); expect(log.json).toBe(1); expect(r).toMatchObject({zmin: 10, zmax: 14});
    expect(prog.at(-1)).toBe(5); expect([...prog].sort((a, b) => a - b)).toEqual(prog);
    const pm = await PmReader.open(r.blob), t = [...tilesOf(tinyZone, 10, 14)].at(-1)!;
    expect(new TextDecoder().decode((await pm.getTile(t.z, t.x, t.y))!)).toContain(`/${t.z}/${t.x}/${t.y}.pbf`);
  });
  test('tuiles absentes (404) ignorées ; aucune tuile du tout : refus', async () => {
    const t0 = [...tilesOf(tinyZone, 10, 14)][0]!, a = server({missing: u => u.includes(`/${t0.z}/${t0.x}/${t0.y}.pbf`)});
    expect((await run(a.f)).count).toBe(4);
    forgetPartial(); await expect(run(server({missing: () => true}).f)).rejects.toThrow('aucune tuile');
  });
  test('reprise après 503 puis 429 (Retry-After), échec définitif après 3 reprises', async () => {
    expect((await run(server({fail: (_u, n) => n < 3 ? (n === 1 ? 503 : 429) : null}).f)).count).toBe(5);
    forgetPartial(); await expect(run(server({fail: () => 503}).f)).rejects.toMatchObject({code: 'network'});
    forgetPartial(); await expect(run(server({fail: () => 403}).f)).rejects.toThrow('HTTP 403');
  });
  test('annulation puis reprise : les tuiles reçues ne sont pas retéléchargées', async () => {
    const ac = new AbortController(); let first = true;
    const {f, log} = server({fail: (u, n) => { if (first && n === 1 && /\/12\//.test(u)) { first = false; ac.abort(); } return null; }});
    await expect(run(f, tinyZone, ac.signal)).rejects.toMatchObject({code: 'cancelled'});
    expect(hasPartial(tinyZone)).toBe(true);
    const before = log.tiles.length, r = await run(f);
    expect(r.count).toBe(5); expect(log.tiles.length - before).toBe(2);   // seules les deux dernières tuiles (zooms 13 et 14) manquaient
    expect(hasPartial(tinyZone)).toBe(false);   // paquet terminé : rien n'est gardé
  });
  test('adresse de tuiles hors OpenFreeMap : refusée ; zone trop grande ou trop lourde : refusée', async () => {
    await expect(tileTemplate(new AbortController().signal, server({tpl: 'https://evil.example/{z}/{x}/{y}.pbf'}).f)).rejects.toMatchObject({code: 'tilejson'});
    await expect(tileTemplate(new AbortController().signal, server({tpl: 'https://tiles.openfreemap.org/planet/v/pas-de-modele.pbf'}).f)).rejects.toThrow(PackError);
    await expect(run(server().f, {w: -10, s: 40, e: 10, n: 50})).rejects.toMatchObject({code: 'size'});
    const f = (async (url: string) => url === OFM_URL ? new Response(JSON.stringify({tiles: [TPL]})) : new Response(new Uint8Array(1024).map((_, i) => (i * 7919) % 251))) as unknown as typeof fetch;   // tuiles de 1 Ko compressibles : pas de refus
    expect((await run(f)).count).toBe(5);
  });
});

describe('stockage (repli en mémoire sans IndexedDB)', () => {
  const rec = (id: string, extra: Partial<MapRecord> = {}): MapRecord => ({id, name: 'Blois ' + id, savedAt: '2026-12-09T10:0' + id.length + ':00.000Z', bbox: [1.31, 47.57, 1.35, 47.6], source: 's', objects: {bytes: 3, count: 1, format: 'geojson', origin: 'app', file: 'b.geojson'}, ...extra});
  test('ajout, lecture, renommage, retrait d\'un fichier puis de la carte', async () => {
    const ok = await putMap(rec('a1', {tiles: {bytes: 5, count: 2, zmin: 10, zmax: 14}}), {objects: new Blob(['{}']), tiles: new Blob(['PMTILES'])});
    expect(ok).toBe(false);   // pas d'IndexedDB sous Node : gardé en mémoire
    expect((await listMaps()).map(m => m.id)).toContain('a1');
    expect(await (await getBlob('a1', 'objects'))!.text()).toBe('{}');
    await renameMap('a1', '  Nouveau nom  '); expect((await getMap('a1'))!.name).toBe('Nouveau nom');
    await renameMap('a1', '   '); expect((await getMap('a1'))!.name).toBe('Nouveau nom');   // nom vide : inchangé
    await removeMap('a1', 'tiles'); expect((await getMap('a1'))!.tiles).toBeUndefined(); expect(await getBlob('a1', 'tiles')).toBeUndefined();
    await removeMap('a1', 'objects'); expect(await getMap('a1')).toBeUndefined();   // plus aucun fichier : la carte disparaît
    expect(await sweep()).toBe(0);
  });
  test('liste : la plus récente d\'abord ; enregistrement invalide ignoré', async () => {
    await putMap(rec('b', {savedAt: '2026-01-01T00:00:00.000Z'}), {objects: new Blob(['1'])}); await putMap(rec('cc', {savedAt: '2026-06-01T00:00:00.000Z'}), {objects: new Blob(['2'])});
    const ids = (await listMaps()).map(m => m.id); expect(ids.indexOf('cc')).toBeLessThan(ids.indexOf('b'));
    await removeMap('b'); await removeMap('cc'); await removeMap('inconnue');
  });
});

// ---------- Noms de lieux (#205) ----------
import {inBox, matchLocal, norm, placesFromElements, placesFromGeoJson, placesFromText} from '../../src/core/offline/places.js';
describe('noms de lieux hors ligne', () => {
  const gj = {type: 'FeatureCollection', features: [
    {type: 'Feature', geometry: {type: 'Point', coordinates: [1.3359, 47.5861]}, properties: {place: 'city', name: 'Blois'}},
    {type: 'Feature', geometry: {type: 'Point', coordinates: [1.31, 47.59]}, properties: {place: 'suburb', name: 'Vienne'}},
    {type: 'Feature', geometry: {type: 'Point', coordinates: [1.2, 47.5]}, properties: {place: 'hamlet', name: 'Blois'}},
    {type: 'Feature', geometry: {type: 'LineString', coordinates: [[0, 0], [1, 1]]}, properties: {place: 'city', name: 'Ligne'}},
    {type: 'Feature', geometry: {type: 'Point', coordinates: [500, 47]}, properties: {place: 'city', name: 'Hors bornes'}}]};
  test('lit les points nommés du GeoJSON, écarte les lignes et les positions invalides', () => {
    const p = placesFromGeoJson(gj); expect(p.map(x => x.n)).toEqual(['Blois', 'Vienne', 'Blois']);
    expect(p[0]).toMatchObject({la: 47.5861, lo: 1.3359, c: 'city'});
  });
  test('lit les nœuds place d\'un JSON OSM et d\'un texte', () => {
    const els = [{type: 'node', lat: 47.5, lon: 1.3, tags: {place: 'village', name: 'Chouzy'}}, {type: 'node', lat: 47.5, lon: 1.3, tags: {name: 'Sans place'}}, {type: 'way', tags: {place: 'city', name: 'x'}}];
    expect(placesFromElements(els).map(x => x.n)).toEqual(['Chouzy']);
    expect(placesFromText(JSON.stringify({elements: els})).map(x => x.n)).toEqual(['Chouzy']);
    expect(placesFromText('<osm/>')).toEqual([]);
  });
  test('compare sans accents ni majuscules, villes avant quartiers', () => {
    expect(norm('Saint-Aignan  Éè')).toBe('saint aignan ee');
    const maps = [{id: 'a', name: 'Blois centre', bbox: [1.2, 47.5, 1.4, 47.7] as [number, number, number, number], places: placesFromGeoJson(gj)}];
    const r = matchLocal('blois', maps); expect(r[0]!.name).toBe('Blois centre'); expect(r.map(x => x.name)).toContain('Blois');
    expect(matchLocal('vienne', maps)[0]).toMatchObject({name: 'Vienne', map: 'Blois centre'}); expect(matchLocal('b', maps)).toEqual([]); expect(matchLocal('zzz', maps)).toEqual([]);
    expect(inBox([1.2, 47.5, 1.4, 47.7], 47.6, 1.3)).toBe(true); expect(inBox([1.2, 47.5, 1.4, 47.7], 48, 1.3)).toBe(false);
  });
});

// ---------- Sauvegarde des données de l'appareil (#206) ----------
import {backupName, catOf, openBackup, packBackup, summarize, type Entry} from '../../src/core/device-data/backup.js';
describe('sauvegarde de l\'appareil', () => {
  const png = new Blob([new Uint8Array([1, 2, 3, 4, 5])], {type: 'image/png'});
  const entries: Entry[] = [
    {store: 'documents', key: 'p1', value: {id: 'p1', name: 'Blois', doc: {a: 1}}},
    {store: 'history', key: 'p1', value: {undo: [1, 2]}}, {store: 'history', key: 'series:s1', value: {undo: []}},
    {store: 'series', key: 's1', value: {id: 's1'}},
    {store: 'images', key: 'ab', value: {blob: png, w: 2, h: 3, name: 'x.png', size: 5}},
    {store: 'maps', key: 'm1', value: {id: 'm1', name: 'Carte'}}, {store: 'mapblobs', key: 'm1:tiles', value: new Blob(['PMTiles'])}];
  test('aller-retour : valeurs JSON et fichiers binaires restitués, préférences filtrées', async () => {
    const file = packBackup(entries, {'cms:uiScale': '120', 'autre': 'x', 'cms:../etc': 'y'}, '2.4.0', '2026-12-09T10:00:00Z');
    const o = await openBackup(file);
    expect(o.entries).toHaveLength(7); expect(o.entries[0]!.value).toEqual({id: 'p1', name: 'Blois', doc: {a: 1}});
    const img = o.entries[4]!.value as {blob: Blob; w: number}; expect(img.w).toBe(2); expect(img.blob.type).toBe('image/png'); expect([...new Uint8Array(await img.blob.arrayBuffer())]).toEqual([1, 2, 3, 4, 5]);
    expect(await (o.entries[6]!.value as Blob).text()).toBe('PMTiles'); expect(o.prefs).toEqual({'cms:uiScale': '120'});
    expect(summarize(o)).toEqual({posters: 1, series: 1, recipes: 0, images: 1, maps: 1, prefs: 1});
  });
  test('catégories : l\'historique d\'une Série suit les Séries', () => {
    expect(catOf('history', 'series:s1')).toBe('series'); expect(catOf('history', 'p1')).toBe('posters'); expect(catOf('mapblobs', 'm:tiles')).toBe('maps'); expect(backupName(new Date(2026, 11, 9))).toBe('city-map-studio-sauvegarde-2026-12-09.cmsbak');
  });
  test('fichiers invalides refusés : signature, tronqué, magasin inconnu', async () => {
    await expect(openBackup(new Blob(['pas une sauvegarde']))).rejects.toThrow(/sauvegarde/);
    const ok = packBackup(entries, {}, '2.4.0'); await expect(openBackup(ok.slice(0, ok.size - 3))).rejects.toThrow(/tronqué/);
    const evil = packBackup([{store: 'documents', key: 'a', value: 1}], {}, '2.4.0'), txt = (await evil.text()).replace('"documents"', '"cookies"');
    await expect(openBackup(new Blob([txt]))).rejects.toThrow();
  });
});
