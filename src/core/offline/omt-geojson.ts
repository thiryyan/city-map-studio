/* City Map Studio — Cartes hors ligne : objets des tuiles OpenMapTiles (moteur GPU) → fichier GeoJSON relu par le moteur Fichier (module pur).
 * Les tuiles d'OpenFreeMap ne sont pas des données OpenStreetMap brutes : géométries simplifiées et découpées par tuile, étiquettes réduites au
 * schéma OpenMapTiles. Chaque objet reçoit ici des étiquettes de type OSM (highway, natural, building, name…) que parseOsm comprend déjà,
 * et garde sa couche d'origine (omt_layer, omt_class). Un bloc `cms_map` (membre étranger de la FeatureCollection, permis par la RFC 7946)
 * porte les métadonnées : zone, date, source, attribution et licence. */
import type {Bbox} from './tiles.js';

export const MAP_FORMAT = 'city-map-studio/map', MAP_VERSION = 1, MAP_KEY = 'cms_map';
/** Couches OpenMapTiles lues */
export const OMT_LAYERS = ['water', 'waterway', 'landcover', 'park', 'building', 'transportation', 'transportation_name', 'place', 'water_name'] as const;
export const SOURCE_TEXT = 'OpenFreeMap (tuiles vectorielles OpenMapTiles)';
export const ATTRIBUTION_TEXT = '© contributeurs OpenStreetMap · OpenFreeMap · © OpenMapTiles';
export const LICENSE_TEXT = 'Open Database License (ODbL) 1.0 · https://www.openstreetmap.org/copyright';
export const NOTE_TEXT = 'Objets extraits de tuiles vectorielles : géométries simplifiées et découpées par tuile, étiquettes réduites au schéma OpenMapTiles. Ce n’est pas un extrait OpenStreetMap brut.';

/** Objet lu dans une tuile (MapLibre : querySourceFeatures) */
export interface RawFeature { layer: string; geometry: {type: string; coordinates: unknown} | null; properties: Record<string, unknown> | null }
type Tags = Record<string, string>;

const HIGHWAY: Record<string, string> = {motorway: 'motorway', trunk: 'trunk', primary: 'primary', secondary: 'secondary', tertiary: 'tertiary', minor: 'residential', service: 'service', track: 'track', path: 'path'};
const NAMED_STREETS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor'];
const TRANSIT = ['subway', 'tram', 'light_rail', 'monorail'];
const WATERWAY = ['river', 'canal', 'stream'];
const PLACES = ['city', 'town', 'borough', 'suburb', 'village', 'quarter', 'neighbourhood', 'hamlet', 'locality', 'isolated_dwelling'];
const GEOM: Record<string, string[]> = {water: ['Polygon', 'MultiPolygon'], landcover: ['Polygon', 'MultiPolygon'], park: ['Polygon', 'MultiPolygon'], building: ['Polygon', 'MultiPolygon'],
  waterway: ['LineString', 'MultiLineString'], transportation: ['LineString', 'MultiLineString'], transportation_name: ['LineString', 'MultiLineString'], place: ['Point'], water_name: ['Point']};

const text = (v: unknown) => typeof v === 'string' ? v.trim().slice(0, 160) : '';
/** Étiquettes de type OSM d'un objet de tuile, ou null s'il n'est pas dessiné par l'application */
export function tagsOf(layer: string, p: Record<string, unknown>): Tags | null {
  const cls = text(p.class), sub = text(p.subclass), name = text(p['name:fr']) || text(p['name:latin']) || text(p.name);
  const nm: Tags = name ? {name} : {};
  let t: Tags | null = null;
  switch (layer) {
    case 'water': t = p.intermittent === 1 ? null : {natural: 'water', ...nm}; break;
    case 'waterway': t = WATERWAY.includes(cls) ? {waterway: cls, ...nm} : null; break;
    case 'landcover': t = ({grass: {landuse: 'grass'}, wood: {natural: 'wood'}, farmland: {landuse: 'farmland'}, wetland: {natural: 'wetland'}} as Record<string, Tags>)[cls] ?? null; break;
    case 'park': t = {leisure: 'park', ...nm}; break;
    case 'building': { const h = Number(p.render_height); t = {building: 'yes', ...(Number.isFinite(h) && h > 0 ? {height: String(Math.round(h * 10) / 10)} : {})}; break; }
    case 'transportation': {
      const br: Tags = p.brunnel === 'tunnel' ? {tunnel: 'yes'} : p.brunnel === 'bridge' ? {bridge: 'yes'} : {};
      if (cls === 'rail') t = {railway: 'rail', ...br};
      else if (cls === 'transit') t = {railway: TRANSIT.includes(sub) ? sub : 'subway', ...br};
      else if (cls === 'ferry') t = {route: 'ferry'};
      else if (HIGHWAY[cls]) t = {highway: HIGHWAY[cls]!, ...br};
      break; }
    case 'transportation_name': t = name && NAMED_STREETS.includes(cls) ? {highway: HIGHWAY[cls]!, name} : null; break;
    case 'place': t = name && PLACES.includes(cls) ? {place: cls, name} : null; break;
    case 'water_name': t = name ? {natural: 'water', name} : null; break;
  }
  return t ? {...t, omt_layer: layer, ...(cls ? {omt_class: cls} : {})} : null;
}

// ---------- Géométrie ----------
const r6 = (v: number) => Math.round(v * 1e6) / 1e6;
type Pt = [number, number];
const line = (c: unknown): Pt[] => { const out: Pt[] = []; for (const q of c as number[][]) { const p: Pt = [r6(q[0]!), r6(q[1]!)], l = out.at(-1); if (!l || l[0] !== p[0] || l[1] !== p[1]) out.push(p); } return out; };
const ring = (c: unknown): Pt[] => { const r = line(c); if (r.length > 1 && (r[0]![0] !== r.at(-1)![0] || r[0]![1] !== r.at(-1)![1])) r.push([...r[0]!]); return r; };
/** Géométrie arrondie (6 décimales, environ 11 cm), sans points doublons ni parties dégénérées ; null s'il n'en reste rien */
export function cleanGeometry(g: {type: string; coordinates: unknown}): {type: string; coordinates: unknown} | null {
  const c = g.coordinates;
  if (g.type === 'Point') { const a = c as number[]; return Number.isFinite(a[0]) && Number.isFinite(a[1]) ? {type: 'Point', coordinates: [r6(a[0]!), r6(a[1]!)]} : null; }
  if (g.type === 'LineString') { const l = line(c); return l.length > 1 ? {type: 'LineString', coordinates: l} : null; }
  if (g.type === 'MultiLineString') { const ls = (c as unknown[]).map(line).filter(l => l.length > 1); return ls.length ? {type: ls.length === 1 ? 'LineString' : 'MultiLineString', coordinates: ls.length === 1 ? ls[0] : ls} : null; }
  const poly = (p: unknown) => { const rs = (p as unknown[]).map(ring).filter(r => r.length >= 4); return rs.length && (p as unknown[]).length ? rs : null; };
  if (g.type === 'Polygon') { const p = poly(c); return p ? {type: 'Polygon', coordinates: p} : null; }
  if (g.type === 'MultiPolygon') { const ps = (c as unknown[]).map(poly).filter(Boolean); return ps.length ? {type: ps.length === 1 ? 'Polygon' : 'MultiPolygon', coordinates: ps.length === 1 ? ps[0] : ps} : null; }
  return null;
}
function boundsOf(c: unknown, b = {w: 180, s: 90, e: -180, n: -90}): typeof b {
  if (typeof (c as number[])[0] === 'number') { const [x, y] = c as number[]; b.w = Math.min(b.w, x!); b.e = Math.max(b.e, x!); b.s = Math.min(b.s, y!); b.n = Math.max(b.n, y!); }
  else for (const d of c as unknown[]) boundsOf(d, b);
  return b;
}
/** Empreinte de 53 bits d'un texte (cyrb53) : doublons d'une tuile à l'autre */
export function hash53(s: string): number {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const ch = s.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

// ---------- Collection ----------
export interface MapMeta { format: typeof MAP_FORMAT; version: number; name: string; savedAt: string; bbox: [number, number, number, number]; zoom: number;
  source: string; attribution: string; license: string; app: string; note: string; counts: Record<string, number> }
export interface Collector { add(fs: RawFeature[]): void; count(): number; counts(): Record<string, number>;
  /** Fichier GeoJSON (Blob assemblé par morceaux : pas de chaîne géante) */
  finish(meta: Omit<MapMeta, 'format' | 'version' | 'counts' | 'bbox'>): Blob }
/** Réunit les objets de plusieurs fenêtres de lecture : seuls ceux de la zone sont gardés, les doublons écartés */
export function collector(bbox: Bbox): Collector {
  const seen = new Set<number>(), parts: string[] = [], counts: Record<string, number> = {};
  let n = 0;
  return {
    add(fs) {
      for (const f of fs) {
        const g = f.geometry, p = f.properties; if (!g || !p || !GEOM[f.layer]?.includes(g.type)) continue;
        const tags = tagsOf(f.layer, p); if (!tags) continue;
        const cg = cleanGeometry(g); if (!cg) continue;
        const b = boundsOf(cg.coordinates); if (b.e < bbox.w || b.w > bbox.e || b.n < bbox.s || b.s > bbox.n) continue;
        const s = JSON.stringify({type: 'Feature', properties: tags, geometry: cg}), k = hash53(s);
        if (seen.has(k)) continue; seen.add(k); parts.push(s); n++; counts[f.layer] = (counts[f.layer] ?? 0) + 1;
      }
    },
    count: () => n, counts: () => ({...counts}),
    finish(meta) {
      const m: MapMeta = {format: MAP_FORMAT, version: MAP_VERSION, ...meta, bbox: [bbox.w, bbox.s, bbox.e, bbox.n], counts: {...counts}};
      const chunks: string[] = []; for (let i = 0; i < parts.length; i += 2000) chunks.push(parts.slice(i, i + 2000).join(',\n'));
      return new Blob([`{"type":"FeatureCollection","${MAP_KEY}":${JSON.stringify(m)},"features":[\n`, chunks.join(',\n'), '\n]}\n'], {type: 'application/geo+json'});
    },
  };
}
/** Métadonnées d'un fichier lu (JSON déjà analysé) : null s'il n'en porte pas ou si elles sont invalides */
export function parseMapMeta(x: unknown): MapMeta | null {
  const m = (x as Record<string, unknown> | null)?.[MAP_KEY] as Partial<MapMeta> | undefined;
  if (!m || typeof m !== 'object' || m.format !== MAP_FORMAT || typeof m.version !== 'number' || m.version > MAP_VERSION) return null;
  const b = m.bbox; if (!Array.isArray(b) || b.length !== 4 || !b.every(Number.isFinite) || !(b[0]! < b[2]!) || !(b[1]! < b[3]!)) return null;
  const s = (v: unknown, d = '') => typeof v === 'string' ? v.slice(0, 300) : d;
  const counts: Record<string, number> = {}; for (const [k, v] of Object.entries(m.counts ?? {})) if (Number.isFinite(v)) counts[k.slice(0, 40)] = v as number;
  return {format: MAP_FORMAT, version: m.version, name: s(m.name, 'Carte').slice(0, 120), savedAt: s(m.savedAt), bbox: b as MapMeta['bbox'], zoom: Number.isFinite(m.zoom) ? m.zoom! : 14,
    source: s(m.source), attribution: s(m.attribution), license: s(m.license), app: s(m.app), note: s(m.note), counts};
}
