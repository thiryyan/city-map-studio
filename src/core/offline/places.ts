/* City Map Studio — Noms de lieux d'une carte gardée (#205) : de quoi retrouver « Blois » sans réseau. Module pur : une carte garde au plus MAX_PLACES noms
 * (villes, quartiers, lieux-dits) avec leur position ; la recherche hors ligne les parcourt, puis les cadres des cartes (nom de la carte, cadre). */
export interface PlaceRef { n: string; la: number; lo: number; c: string }
export type Box = [number, number, number, number];   // ouest, sud, est, nord
export const MAX_PLACES = 300;
const RANK: Record<string, number> = {country: 0, state: 1, region: 1, city: 2, town: 3, village: 4, suburb: 5, quarter: 5, neighbourhood: 6, hamlet: 6, island: 6, isolated_dwelling: 7, locality: 7};
const rank = (c: string) => RANK[c] ?? 8;

/** Texte de comparaison : sans accents, sans majuscules, espaces et tirets réduits */
export const norm = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const ok = (la: unknown, lo: unknown) => typeof la === 'number' && typeof lo === 'number' && Math.abs(la) <= 85.06 && Math.abs(lo) <= 180;

/** Garde les MAX_PLACES noms les plus importants (villes avant lieux-dits), sans doublon de même nom et même classe */
function finish(list: PlaceRef[]): PlaceRef[] {
  const seen = new Set<string>(), out: PlaceRef[] = [];
  for (const p of list.sort((a, b) => rank(a.c) - rank(b.c))) { const k = norm(p.n) + '|' + p.c; if (seen.has(k) || !norm(p.n)) continue; seen.add(k); out.push(p); if (out.length >= MAX_PLACES) break; }
  return out;
}
/** Lieux d'un GeoJSON de la carte (points dont les propriétés portent `place` et `name`) */
export function placesFromGeoJson(j: unknown): PlaceRef[] {
  const fs = (j as {features?: unknown[]} | null)?.features; if (!Array.isArray(fs)) return [];
  const out: PlaceRef[] = [];
  for (const f of fs as {geometry?: {type?: string; coordinates?: unknown[]}; properties?: Record<string, unknown>}[]) {
    const p = f?.properties, g = f?.geometry, c = g?.coordinates;
    if (g?.type !== 'Point' || !Array.isArray(c) || !p || typeof p.place !== 'string' || typeof p.name !== 'string') continue;
    if (ok(c[1], c[0])) out.push({n: p.name.trim().slice(0, 80), la: Math.round((c[1] as number) * 1e5) / 1e5, lo: Math.round((c[0] as number) * 1e5) / 1e5, c: p.place});
  }
  return finish(out);
}
/** Lieux d'éléments OSM (nœuds `place` + `name`) : JSON OSM ou fichier .osm lu */
export function placesFromElements(els: unknown): PlaceRef[] {
  if (!Array.isArray(els)) return [];
  const out: PlaceRef[] = [];
  for (const e of els as {type?: string; lat?: number; lon?: number; tags?: Record<string, string>}[]) {
    const t = e?.tags; if (e?.type !== 'node' || !t || !t.place || !t.name || !ok(e.lat, e.lon)) continue;
    out.push({n: t.name.trim().slice(0, 80), la: Math.round(e.lat! * 1e5) / 1e5, lo: Math.round(e.lon! * 1e5) / 1e5, c: t.place});
  }
  return finish(out);
}
/** Lieux d'un texte JSON (GeoJSON ou JSON OSM) ; liste vide si le texte n'est pas du JSON */
export function placesFromText(txt: string): PlaceRef[] {
  try { const j = JSON.parse(txt); return Array.isArray(j?.elements) ? placesFromElements(j.elements) : placesFromGeoJson(j); } catch { return []; }
}
export const inBox = (b: Box, la: number, lo: number): boolean => lo >= b[0] && lo <= b[2] && la >= b[1] && la <= b[3];

export interface LocalHit { name: string; la: number; lo: number; c: string; map: string; mapId: string }
/** Lieux d'un ensemble de cartes qui répondent à la requête : début de nom d'abord, puis nom contenant la requête ; au plus `max` résultats.
 *  Chaque carte répond aussi par son propre nom (centre de son cadre). */
export function matchLocal(q: string, maps: {id: string; name: string; bbox: Box; places?: PlaceRef[]}[], max = 8): LocalHit[] {
  const nq = norm(q); if (nq.length < 2) return [];
  const hits: {h: LocalHit; s: number}[] = [];
  for (const m of maps) {
    const own = norm(m.name);
    if (own.includes(nq)) hits.push({s: own.startsWith(nq) ? 0 : 1, h: {name: m.name, la: (m.bbox[1] + m.bbox[3]) / 2, lo: (m.bbox[0] + m.bbox[2]) / 2, c: 'map', map: m.name, mapId: m.id}});
    for (const p of m.places ?? []) {
      const np = norm(p.n); if (!np.includes(nq)) continue;
      hits.push({s: (np.startsWith(nq) ? 0 : 1) * 10 + rank(p.c) + 2, h: {name: p.n, la: p.la, lo: p.lo, c: p.c, map: m.name, mapId: m.id}});
    }
  }
  const seen = new Set<string>(), out: LocalHit[] = [];
  for (const x of hits.sort((a, b) => a.s - b.s)) { const k = norm(x.h.name) + '|' + x.h.mapId; if (seen.has(k)) continue; seen.add(k); out.push(x.h); if (out.length >= max) break; }
  return out;
}
