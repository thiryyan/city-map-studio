// City Map Studio — Tuiles vectorielles figées du moteur GPU (#150). Encode en MVT (Mapbox Vector Tile, schéma OpenMapTiles) la ville
// synthétique de tests/fixtures/osm.json, au zoom 14, dans tests/fixtures/tiles/14/{x}/{y}.pbf. Aucune dépendance, aucun réseau, déterministe :
// le résultat est versionné (tests/node/gpu-tiles.test.ts en vérifie l'empreinte et que ce script le reproduit à l'octet près).
// Usage : node scripts/make-gpu-tiles.mjs [dossier]   (par défaut tests/fixtures/tiles)
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const Z = 14, EXTENT = 4096;

// ---------- Protobuf minimal (varint, champs à longueur déterminée) ----------
const varint = (n, out) => { n = Math.trunc(n); while (n > 127) { out.push((n & 127) | 128); n = Math.floor(n / 128); } out.push(n); };
const key = (field, wire, out) => varint(field * 8 + wire, out);
const bytes = (field, b, out) => { key(field, 2, out); varint(b.length, out); for (const x of b) out.push(x); };
const str = (field, s, out) => bytes(field, [...Buffer.from(s, 'utf8')], out);
const zig = n => (n << 1) ^ (n >> 31);

// ---------- Géométrie MVT ----------
// Une même origine de curseur pour toute la géométrie d'une entité : on réencode en continu
function encodeGeom(rings, close) {
  const o = []; let x = 0, y = 0;
  for (const pts of rings) {
    if (pts.length < (close ? 3 : 2)) continue;
    o.push((1 << 3) | 1, zig(pts[0][0] - x), zig(pts[0][1] - y)); x = pts[0][0]; y = pts[0][1];
    o.push(((pts.length - 1) << 3) | 2); for (const p of pts.slice(1)) { o.push(zig(p[0] - x), zig(p[1] - y)); x = p[0]; y = p[1]; }
    if (close) o.push((1 << 3) | 7);
  }
  return o;
}
const area = pts => { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += (p[0] - q[0]) * (p[1] + q[1]); } return a; };

// ---------- Projection au zoom Z (pixels de tuile, 4096 par tuile) ----------
const wx = lon => (lon + 180) / 360 * 2 ** Z;
const wy = lat => { const s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** Z; };

/** Entités OMT de la ville synthétique : {layer, type: 'polygon' | 'line', rings: [[lon, lat]…][], props} */
export function features(osm) {
  const out = [], pts = g => g.map(p => [p.lon, p.lat]);
  // Les tuiles OpenMapTiles découpent les rues par tronçons (entre deux carrefours) ; ici, tous les 3 sommets : le filtre « within » du
  // quartier en relief ne retient que les tronçons entièrement dans le rayon, comme sur de vraies tuiles
  const pieces = g => { const r = []; for (let i = 0; i < g.length - 1; i += 2) r.push(g.slice(i, Math.min(i + 3, g.length))); return r.filter(x => x.length > 1); };
  const cls = {motorway: 'motorway', trunk: 'trunk', primary: 'primary', secondary: 'secondary', tertiary: 'tertiary', residential: 'minor', service: 'service', footway: 'path', path: 'path'};
  for (const e of osm.elements) {
    const t = e.tags || {};
    if (e.type === 'relation' && t.natural === 'water') {
      const outer = e.members.filter(m => m.role !== 'inner').map(m => pts(m.geometry)), inner = e.members.filter(m => m.role === 'inner').map(m => pts(m.geometry));
      out.push({layer: 'water', type: 'polygon', rings: [...outer, ...inner], outerCount: outer.length, props: {class: 'lake'}});
    } else if (e.type === 'way' && e.geometry) {
      const g = pts(e.geometry);
      if (t.waterway) out.push({layer: 'waterway', type: 'line', rings: [g], props: {class: t.waterway}});
      else if (t.railway === 'rail') for (const q of pieces(g)) out.push({layer: 'transportation', type: 'line', rings: [q], props: {class: 'rail'}});
      else if (t.highway && cls[t.highway]) for (const q of pieces(g)) out.push({layer: 'transportation', type: 'line', rings: [q], props: {class: cls[t.highway]}});
      else if (t.leisure === 'park') out.push({layer: 'park', type: 'polygon', rings: [g], outerCount: 1, props: {class: 'park'}});
      else if (t.landuse === 'grass' || t.natural === 'wood') out.push({layer: 'landcover', type: 'polygon', rings: [g], outerCount: 1, props: {class: t.natural === 'wood' ? 'wood' : 'grass'}});
      else if (t.building) out.push({layer: 'building', type: 'polygon', rings: [g], outerCount: 1, props: {}});
    }
  }
  return out;
}

/** Tuile (x, y) au zoom Z : octets MVT, ou null si aucune entité ne la touche */
export function tile(feats, x, y) {
  const layers = new Map();
  for (const f of feats) {
    const rings = f.rings.map(r => r.map(([lon, lat]) => [Math.round((wx(lon) - x) * EXTENT), Math.round((wy(lat) - y) * EXTENT)]));
    const all = rings.flat(), x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0])), y0 = Math.min(...all.map(p => p[1])), y1 = Math.max(...all.map(p => p[1]));
    if (x1 < 0 || y1 < 0 || x0 > EXTENT || y0 > EXTENT) continue;                      // hors de la tuile (non rognée : les entités qui la traversent sont gardées entières)
    let rs = rings;
    if (f.type === 'polygon') rs = rings.map((r, i) => { const a = area(r); return (i < f.outerCount ? a > 0 : a < 0) ? r : [...r].reverse(); });
    if (!layers.has(f.layer)) layers.set(f.layer, []);
    layers.get(f.layer).push({type: f.type === 'polygon' ? 3 : 2, geom: encodeGeom(rs, f.type === 'polygon'), props: f.props});
  }
  if (!layers.size) return null;
  const tileOut = [];
  for (const name of [...layers.keys()].sort()) {                                        // couches dans l'ordre alphabétique : sortie stable
    const fs = layers.get(name), keys = [], values = [], L = [];
    str(1, name, L); // nom
    for (const f of fs) {
      const tags = [];
      for (const k of Object.keys(f.props).sort()) {
        let ki = keys.indexOf(k); if (ki < 0) { ki = keys.length; keys.push(k); }
        let vi = values.indexOf(f.props[k]); if (vi < 0) { vi = values.length; values.push(f.props[k]); }
        tags.push(ki, vi);
      }
      const F = [];
      if (tags.length) { const p = []; for (const t of tags) varint(t, p); bytes(2, p, F); }
      key(3, 0, F); varint(f.type, F);
      const g = []; for (const c of f.geom) varint(c, g); bytes(4, g, F);
      bytes(2, F, L);
    }
    for (const k of keys) str(3, k, L);
    for (const v of values) { const V = []; str(1, String(v), V); bytes(4, V, L); }
    key(5, 0, L); varint(EXTENT, L);
    key(15, 0, L); varint(2, L);
    bytes(3, L, tileOut);
  }
  return Uint8Array.from(tileOut);
}

/** Toutes les tuiles du zoom Z qui touchent la ville : [{x, y, data}] */
export function allTiles(osm) {
  const feats = features(osm), xs = [], ys = [];
  for (const f of feats) for (const r of f.rings) for (const [lon, lat] of r) { xs.push(Math.floor(wx(lon))); ys.push(Math.floor(wy(lat))); }
  const out = [];
  for (let x = Math.min(...xs); x <= Math.max(...xs); x++) for (let y = Math.min(...ys); y <= Math.max(...ys); y++) { const data = tile(feats, x, y); if (data) out.push({x, y, data}); }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = path.resolve(ROOT, process.argv[2] || 'tests/fixtures/tiles');
  rmSync(dir, {recursive: true, force: true});
  const osm = JSON.parse(readFileSync(path.join(ROOT, 'tests/fixtures/osm.json'), 'utf8')), list = allTiles(osm);
  for (const {x, y, data} of list) { mkdirSync(path.join(dir, String(Z), String(x)), {recursive: true}); writeFileSync(path.join(dir, String(Z), String(x), `${y}.pbf`), data); }
  const h = createHash('sha256'); for (const {data} of list) h.update(data);
  console.log(`✓ ${list.length} tuiles z${Z} (${list.reduce((s, t) => s + t.data.length, 0)} octets) → ${path.relative(ROOT, dir)} · empreinte ${h.digest('hex').slice(0, 16)}`);
}
