/* City Map Studio — Cartes hors ligne : lecture et écriture du format PMTiles version 3 (archive de tuiles en un seul fichier ; module pur).
 * Spécification : https://github.com/protomaps/PMTiles/blob/main/spec/v3/spec.md. Ce module n'écrit que ce dont l'application a besoin
 * (tuiles vectorielles, annuaire racine et, au-delà de 16 Ko, annuaires de feuilles) et lit aussi les archives d'autres outils.
 * Les tuiles sont gardées compressées en gzip (CompressionStream), l'annuaire aussi. Tout passe par des Blob : rien n'est recopié en mémoire. */

export const HEADER_BYTES = 127, ROOT_MAX = 16384;
export const COMPRESSION = {unknown: 0, none: 1, gzip: 2} as const;
export const TILE_TYPE_MVT = 1;

export interface PmHeader {
  rootOffset: number; rootLength: number; metaOffset: number; metaLength: number; leafOffset: number; leafLength: number;
  dataOffset: number; dataLength: number; tiles: number; entries: number; contents: number; clustered: boolean;
  internalCompression: number; tileCompression: number; tileType: number; minZoom: number; maxZoom: number;
  minLon: number; minLat: number; maxLon: number; maxLat: number; centerZoom: number; centerLon: number; centerLat: number;
}
export interface PmEntry { tileId: number; offset: number; length: number; runLength: number }

// ---------- Identifiant de tuile (courbe de Hilbert, zoom par zoom) ----------
const rotate = (n: number, xy: [number, number], rx: number, ry: number) => {
  if (ry === 0) { if (rx === 1) { xy[0] = n - 1 - xy[0]; xy[1] = n - 1 - xy[1]; } const t = xy[0]; xy[0] = xy[1]; xy[1] = t; }
};
export function zxyToTileId(z: number, x: number, y: number): number {
  if (!Number.isInteger(z) || z < 0 || z > 26) throw new Error('zoom hors limites');
  const n = 2 ** z; if (x < 0 || y < 0 || x >= n || y >= n) throw new Error('tuile hors limites');
  let acc = 0; for (let t = 0; t < z; t++) acc += 4 ** t;
  const xy: [number, number] = [x, y]; let d = 0;
  for (let s = n / 2; s >= 1; s /= 2) {
    const rx = (xy[0] & s) > 0 ? 1 : 0, ry = (xy[1] & s) > 0 ? 1 : 0;
    d += s * s * ((3 * rx) ^ ry); rotate(s, xy, rx, ry);
  }
  return acc + d;
}
export function tileIdToZxy(id: number): [number, number, number] {
  let acc = 0;
  for (let z = 0; z < 27; z++) {
    const count = 4 ** z;
    if (acc + count > id) {
      const n = 2 ** z, xy: [number, number] = [0, 0]; let t = id - acc;
      for (let s = 1; s < n; s *= 2) {
        const rx = Math.floor(t / 2) % 2, ry = (t % 2) ^ rx;
        rotate(s, xy, rx, ry); xy[0] += s * rx; xy[1] += s * ry; t = Math.floor(t / 4);
      }
      return [z, xy[0], xy[1]];
    }
    acc += count;
  }
  throw new Error('identifiant de tuile hors limites');
}

// ---------- Compression ----------
const pipe = async (data: Blob | Uint8Array, t: CompressionStream | DecompressionStream) => {
  const src = data instanceof Blob ? data.stream() : new Blob([data as BlobPart]).stream();
  return new Uint8Array(await new Response(src.pipeThrough(t as ReadableWritablePair<Uint8Array, Uint8Array>)).arrayBuffer());
};
export const gzip = (d: Blob | Uint8Array) => pipe(d, new CompressionStream('gzip'));
export const gunzip = (d: Blob | Uint8Array) => pipe(d, new DecompressionStream('gzip'));
async function decode(data: Uint8Array, compression: number): Promise<Uint8Array> {
  if (compression === COMPRESSION.gzip) return gunzip(data);
  if (compression === COMPRESSION.none || compression === COMPRESSION.unknown) return data;
  throw new Error('compression non prise en charge');
}

// ---------- Entiers variables ----------
function putVarint(out: number[], v: number) { while (v >= 128) { out.push((v % 128) | 128); v = Math.floor(v / 128); } out.push(v); }
function readVarint(b: Uint8Array, at: {i: number}): number {
  let v = 0, mul = 1;
  for (let k = 0; k < 9; k++) { if (at.i >= b.length) throw new Error('annuaire tronqué'); const c = b[at.i++]!; v += (c & 127) * mul; if (c < 128) return v; mul *= 128; }
  throw new Error('entier variable invalide');
}

// ---------- Annuaires ----------
export function encodeDirectory(entries: PmEntry[]): Uint8Array {
  const out: number[] = []; putVarint(out, entries.length);
  let last = 0; for (const e of entries) { putVarint(out, e.tileId - last); last = e.tileId; }
  for (const e of entries) putVarint(out, e.runLength);
  for (const e of entries) putVarint(out, e.length);
  entries.forEach((e, i) => { const p = entries[i - 1]; putVarint(out, i > 0 && e.offset === p!.offset + p!.length ? 0 : e.offset + 1); });
  return Uint8Array.from(out);
}
export function decodeDirectory(b: Uint8Array): PmEntry[] {
  const at = {i: 0}, n = readVarint(b, at); if (n > 4_000_000) throw new Error('annuaire trop grand');
  const es: PmEntry[] = Array.from({length: n}, () => ({tileId: 0, offset: 0, length: 0, runLength: 0}));
  let last = 0; for (const e of es) { last += readVarint(b, at); e.tileId = last; }
  for (const e of es) e.runLength = readVarint(b, at);
  for (const e of es) e.length = readVarint(b, at);
  es.forEach((e, i) => { const v = readVarint(b, at); e.offset = v === 0 && i > 0 ? es[i - 1]!.offset + es[i - 1]!.length : v - 1; });
  return es;
}

// ---------- En-tête ----------
const E7 = 1e7;
export function encodeHeader(h: PmHeader): Uint8Array {
  const b = new Uint8Array(HEADER_BYTES), v = new DataView(b.buffer);
  b.set([0x50, 0x4d, 0x54, 0x69, 0x6c, 0x65, 0x73, 3]);   // « PMTiles » puis la version 3
  const u64 = (o: number, x: number) => v.setBigUint64(o, BigInt(x), true);
  u64(8, h.rootOffset); u64(16, h.rootLength); u64(24, h.metaOffset); u64(32, h.metaLength); u64(40, h.leafOffset); u64(48, h.leafLength);
  u64(56, h.dataOffset); u64(64, h.dataLength); u64(72, h.tiles); u64(80, h.entries); u64(88, h.contents);
  b[96] = h.clustered ? 1 : 0; b[97] = h.internalCompression; b[98] = h.tileCompression; b[99] = h.tileType; b[100] = h.minZoom; b[101] = h.maxZoom;
  v.setInt32(102, Math.round(h.minLon * E7), true); v.setInt32(106, Math.round(h.minLat * E7), true);
  v.setInt32(110, Math.round(h.maxLon * E7), true); v.setInt32(114, Math.round(h.maxLat * E7), true);
  b[118] = h.centerZoom; v.setInt32(119, Math.round(h.centerLon * E7), true); v.setInt32(123, Math.round(h.centerLat * E7), true);
  return b;
}
export function decodeHeader(b: Uint8Array): PmHeader {
  if (b.length < HEADER_BYTES || String.fromCharCode(...b.subarray(0, 7)) !== 'PMTiles') throw new Error('ce fichier n’est pas une archive PMTiles');
  if (b[7] !== 3) throw new Error(`PMTiles version ${b[7]} non prise en charge (version 3 attendue)`);
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), u64 = (o: number) => Number(v.getBigUint64(o, true)), i32 = (o: number) => v.getInt32(o, true) / E7;
  return {rootOffset: u64(8), rootLength: u64(16), metaOffset: u64(24), metaLength: u64(32), leafOffset: u64(40), leafLength: u64(48), dataOffset: u64(56), dataLength: u64(64),
    tiles: u64(72), entries: u64(80), contents: u64(88), clustered: b[96] === 1, internalCompression: b[97]!, tileCompression: b[98]!, tileType: b[99]!, minZoom: b[100]!, maxZoom: b[101]!,
    minLon: i32(102), minLat: i32(106), maxLon: i32(110), maxLat: i32(114), centerZoom: b[118]!, centerLon: i32(119), centerLat: i32(123)};
}

// ---------- Écriture ----------
export interface PmTileIn { z: number; x: number; y: number; data: Blob }
export interface PmWriteOptions { minZoom: number; maxZoom: number; bbox: {w: number; s: number; e: number; n: number}; metadata?: Record<string, unknown> }
/** Archive PMTiles de tuiles vectorielles : data de chaque tuile = octets de la tuile, DÉJÀ compressés en gzip */
export async function writePmtiles(tiles: PmTileIn[], o: PmWriteOptions): Promise<{blob: Blob; bytes: number; count: number}> {
  const sorted = tiles.map(t => ({id: zxyToTileId(t.z, t.x, t.y), data: t.data})).sort((a, b) => a.id - b.id);
  for (let i = 1; i < sorted.length; i++) if (sorted[i]!.id === sorted[i - 1]!.id) throw new Error('tuile en double');
  let off = 0; const entries: PmEntry[] = sorted.map(t => { const e = {tileId: t.id, offset: off, length: t.data.size, runLength: 1}; off += t.data.size; return e; });
  // Annuaire racine seul s'il tient dans 16 Ko avec l'en-tête ; sinon annuaires de feuilles (par paquets de plus en plus grands)
  let root = await gzip(encodeDirectory(entries)), leaves = new Uint8Array(0);
  if (root.length > ROOT_MAX - HEADER_BYTES - 1024) {
    for (let size = 1024; size <= Math.max(1024, entries.length); size *= 2) {
      const parts: Uint8Array[] = [], rootEntries: PmEntry[] = []; let at = 0;
      for (let i = 0; i < entries.length; i += size) {
        const chunk = await gzip(encodeDirectory(entries.slice(i, i + size)));
        rootEntries.push({tileId: entries[i]!.tileId, offset: at, length: chunk.length, runLength: 0}); at += chunk.length; parts.push(chunk);
      }
      root = await gzip(encodeDirectory(rootEntries));
      leaves = new Uint8Array(at); let p = 0; for (const c of parts) { leaves.set(c, p); p += c.length; }
      if (root.length <= ROOT_MAX - HEADER_BYTES - 1024) break;
    }
  }
  const meta = await gzip(new TextEncoder().encode(JSON.stringify(o.metadata ?? {})));
  const {w, s, e, n} = o.bbox, rootOffset = HEADER_BYTES, metaOffset = rootOffset + root.length, leafOffset = metaOffset + meta.length, dataOffset = leafOffset + leaves.length;
  const header = encodeHeader({rootOffset, rootLength: root.length, metaOffset, metaLength: meta.length, leafOffset, leafLength: leaves.length, dataOffset, dataLength: off,
    tiles: entries.length, entries: entries.length, contents: entries.length, clustered: true, internalCompression: COMPRESSION.gzip, tileCompression: COMPRESSION.gzip,
    tileType: TILE_TYPE_MVT, minZoom: o.minZoom, maxZoom: o.maxZoom, minLon: w, minLat: s, maxLon: e, maxLat: n, centerZoom: o.maxZoom, centerLon: (w + e) / 2, centerLat: (s + n) / 2});
  const parts: BlobPart[] = [header as BlobPart, root as BlobPart, meta as BlobPart, leaves as BlobPart, ...sorted.map(t => t.data)];
  const blob = new Blob(parts, {type: 'application/octet-stream'});
  return {blob, bytes: blob.size, count: entries.length};
}

// ---------- Lecture ----------
/** Lecteur d'une archive PMTiles tenue dans un Blob (ou un File) */
export class PmReader {
  private dirs = new Map<number, Promise<PmEntry[]>>();
  private constructor(readonly blob: Blob, readonly header: PmHeader, private root: PmEntry[]) {}
  static async open(blob: Blob): Promise<PmReader> {
    const header = decodeHeader(new Uint8Array(await blob.slice(0, HEADER_BYTES).arrayBuffer()));
    if (header.tileType !== TILE_TYPE_MVT) throw new Error('seules les archives de tuiles vectorielles (MVT) sont prises en charge');
    if (header.rootOffset + header.rootLength > blob.size || header.dataOffset + header.dataLength > blob.size) throw new Error('archive PMTiles tronquée');
    const root = decodeDirectory(await decode(new Uint8Array(await blob.slice(header.rootOffset, header.rootOffset + header.rootLength).arrayBuffer()), header.internalCompression));
    return new PmReader(blob, header, root);
  }
  async metadata(): Promise<Record<string, unknown>> {
    const h = this.header; if (!h.metaLength) return {};
    try { return JSON.parse(new TextDecoder().decode(await decode(new Uint8Array(await this.blob.slice(h.metaOffset, h.metaOffset + h.metaLength).arrayBuffer()), h.internalCompression))); } catch { return {}; }
  }
  private leaf(e: PmEntry): Promise<PmEntry[]> {
    let p = this.dirs.get(e.offset);
    if (!p) { const h = this.header; p = this.blob.slice(h.leafOffset + e.offset, h.leafOffset + e.offset + e.length).arrayBuffer()
      .then(b => decode(new Uint8Array(b), h.internalCompression)).then(decodeDirectory); this.dirs.set(e.offset, p); }
    return p;
  }
  private async find(id: number): Promise<PmEntry | null> {
    let es = this.root;
    for (let depth = 0; depth < 4; depth++) {
      let lo = 0, hi = es.length - 1, hit: PmEntry | null = null;
      while (lo <= hi) { const m = (lo + hi) >> 1, e = es[m]!; if (e.tileId <= id) { hit = e; lo = m + 1; } else hi = m - 1; }
      if (!hit) return null;
      if (hit.runLength > 0) return id - hit.tileId < hit.runLength ? hit : null;
      es = await this.leaf(hit);
    }
    return null;
  }
  /** Octets de la tuile, décompressés (null si l'archive ne la contient pas) */
  async getTile(z: number, x: number, y: number): Promise<Uint8Array | null> {
    if (z < this.header.minZoom || z > this.header.maxZoom) return null;
    const e = await this.find(zxyToTileId(z, x, y)); if (!e) return null;
    const h = this.header, at = h.dataOffset + e.offset;
    return decode(new Uint8Array(await this.blob.slice(at, at + e.length).arrayBuffer()), h.tileCompression);
  }
  get bounds() { const h = this.header; return {w: h.minLon, s: h.minLat, e: h.maxLon, n: h.maxLat}; }
}
