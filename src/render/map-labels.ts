/* City Map Studio — Noms sur la carte (#187, lot 11) : quartiers et lieux, eau, rues. Les noms viennent des données du moteur Fichier
 * (parseOsm) ou des tuiles du moteur GPU (couches place, water_name, transportation_name), sous une forme commune (lon, lat) ; un seul
 * tracé, dans la police de l'affiche, sur la passe « over » (au-dessus de la carte, sous les repères) : même rendu avec les deux moteurs.
 * Placement glouton par priorité : un nom qui en chevauche un autre, ou le repère, n'est pas écrit. */
import {REF_W} from '../content/config.js';
import {project, type Rect} from '../core/geo/geo.js';
import {doc} from '../core/scene.js';
import {fxInk} from './vectors.js';
import {fontStr} from './poster-text.js';
import {printTone} from './print-tone.js';
import type {Ctx, MapView} from './poster-types.js';

export type LabelKind = 'place' | 'water' | 'street';
/** Nom à placer : point (lieu, plan d'eau) ou ligne (cours d'eau, rue), en [lon, lat] ; rang : 0 le plus important */
export type MapLabel = {k: LabelKind; name: string; pts: [number, number][]; rank: number};

/** Taille des noms (px pour un cadre de 800 px, × la taille réglée) selon le genre et le rang */
export const LABEL_SIZE = {place: [19, 15, 12, 10], water: [13, 13], street: [9.5, 8.5]} as const;
export const LABEL_MAX = {place: 40, water: 12, street: 60};
/** Classes de lieux retenues, de la plus importante à la moins importante */
export const PLACE_RANK: Record<string, number> = {city: 0, town: 0, borough: 1, suburb: 1, village: 1, quarter: 2, neighbourhood: 2, hamlet: 3, locality: 3, isolated_dwelling: 3};
/** Classes de rues nommées (OSM et OpenMapTiles), par rang */
export const STREET_RANK: Record<string, number> = {motorway: 0, trunk: 0, primary: 0, secondary: 0, tertiary: 1, residential: 1, unclassified: 1, living_street: 1, pedestrian: 1, minor: 1};

/** Noms des données OSM (moteur Fichier) */
export function labelsFromOsm(elements: {type: string; lat?: number; lon?: number; tags?: Record<string, string>; geometry?: ({lat: number; lon: number} | null)[]}[]): MapLabel[] {
  const out: MapLabel[] = [];
  for (const el of elements) {
    const t = el.tags, name = t && (t['name:fr'] || t.name); if (!t || !name) continue;
    const g = (el.geometry || []).filter((p): p is {lat: number; lon: number} => !!p).map(p => [p.lon, p.lat] as [number, number]);
    if (t.place && PLACE_RANK[t.place] !== undefined) {
      const p = el.type === 'node' ? [[el.lon!, el.lat!] as [number, number]] : g.length ? [centroid(g)] : [];
      if (p.length) out.push({k: 'place', name, pts: p, rank: PLACE_RANK[t.place]!});
    } else if (t.waterway === 'river' || t.waterway === 'canal') { if (g.length > 1) out.push({k: 'water', name, pts: g, rank: 0}); }   // le long du cours : avant le centre du plan d'eau
    else if ((t.natural === 'water' || t.water || t.natural === 'bay') && g.length > 2) out.push({k: 'water', name, pts: [centroid(g)], rank: 1});
    else if (t.highway && STREET_RANK[t.highway] !== undefined && g.length > 1) out.push({k: 'street', name, pts: g, rank: STREET_RANK[t.highway]!});
  }
  return out;
}
const centroid = (g: [number, number][]): [number, number] => [g.reduce((a, p) => a + p[0], 0) / g.length, g.reduce((a, p) => a + p[1], 0) / g.length];

/** Noms des tuiles d'une carte MapLibre (moteur GPU) : place, water_name, transportation_name */
export function labelsFromTiles(map: {querySourceFeatures(src: string, o: {sourceLayer: string}): {geometry: {type: string; coordinates: unknown}; properties: Record<string, unknown>}[]}): MapLabel[] {
  const out: MapLabel[] = [], seen = new Set<string>();
  const nm = (p: Record<string, unknown>) => String(p['name:fr'] || p['name:latin'] || p.name || '');
  const lines = (g: {type: string; coordinates: unknown}) => g.type === 'LineString' ? [g.coordinates as [number, number][]] : g.type === 'MultiLineString' ? g.coordinates as [number, number][][] : [];
  const add = (l: MapLabel) => { const key = l.k + '|' + l.name + '|' + l.pts[0]!.map(v => v.toFixed(4)).join(); if (!seen.has(key)) { seen.add(key); out.push(l); } };
  const q = (layer: string) => { try { return map.querySourceFeatures('omt', {sourceLayer: layer}); } catch { return []; } };
  for (const f of q('place')) { const name = nm(f.properties), r = PLACE_RANK[String(f.properties.class)];
    if (name && r !== undefined && f.geometry.type === 'Point') add({k: 'place', name, pts: [f.geometry.coordinates as [number, number]], rank: r}); }
  for (const f of q('water_name')) { const name = nm(f.properties); if (!name) continue;
    if (f.geometry.type === 'Point') add({k: 'water', name, pts: [f.geometry.coordinates as [number, number]], rank: 1});
    else for (const l of lines(f.geometry)) if (l.length > 1) add({k: 'water', name, pts: l, rank: 0}); }
  for (const f of q('transportation_name')) { const name = nm(f.properties), r = STREET_RANK[String(f.properties.class)];
    if (name && r !== undefined) for (const l of lines(f.geometry)) if (l.length > 1) add({k: 'street', name, pts: l, rank: r}); }
  return out;
}

type Box = {x: number; y: number; w: number; h: number; a: number};
/** Coins d'une boîte tournée (centre x, y ; angle a) */
const corners = (b: Box) => { const c = Math.cos(b.a), s = Math.sin(b.a), hw = b.w / 2, hh = b.h / 2;
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([u, v]) => [b.x + u! * c - v! * s, b.y + u! * s + v! * c] as [number, number]); };
/** Deux boîtes tournées se chevauchent (axes séparateurs) */
export function overlap(p: Box, q: Box): boolean {
  const A = corners(p), B = corners(q);
  for (const P of [A, B]) for (let i = 0; i < 2; i++) {
    const [x0, y0] = P[i]!, [x1, y1] = P[i + 1]!, nx = y0 - y1, ny = x1 - x0;
    const pr = (Q: [number, number][]) => Q.map(([x, y]) => x * nx + y * ny), a = pr(A), b = pr(B);
    if (Math.max(...a) < Math.min(...b) || Math.max(...b) < Math.min(...a)) return false;
  }
  return true;
}

/** Morceau de ligne le plus long à l'intérieur du cadre, en px : [x, y][] */
function visibleRuns(pts: [number, number][], r: Rect, view: MapView) {
  const runs: [number, number][][] = []; let cur: [number, number][] = [];
  for (const [lon, lat] of pts) { const p = project(lat, lon, r, view), inside = p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;
    if (inside) cur.push([p.x, p.y]); else { if (cur.length > 1) runs.push(cur); cur = []; } }
  if (cur.length > 1) runs.push(cur);
  return runs;
}
/** Place un texte de longueur w le long d'une ligne : segment le plus long de la ligne (assez droit), centre et angle lisible */
function alongLine(runs: [number, number][][], w: number): {x: number; y: number; a: number} | null {
  let best: {x: number; y: number; a: number; len: number} | null = null;
  for (const run of runs) for (let i = 0; i < run.length - 1; i++) {
    // suite de segments presque alignés à partir de i
    const [x0, y0] = run[i]!; let j = i + 1, len = 0; const a0 = Math.atan2(run[i + 1]![1] - y0, run[i + 1]![0] - x0);
    while (j < run.length) { const [xa, ya] = run[j - 1]!, [xb, yb] = run[j]!, a = Math.atan2(yb - ya, xb - xa);
      if (Math.abs(Math.atan2(Math.sin(a - a0), Math.cos(a - a0))) > 0.35) break; len += Math.hypot(xb - xa, yb - ya); j++; }
    if (len >= w * 1.15 && (!best || len > best.len)) { const [xe, ye] = run[j - 1]!; let a = Math.atan2(ye - y0, xe - x0);
      if (a > Math.PI / 2) a -= Math.PI; else if (a < -Math.PI / 2) a += Math.PI;   // jamais à l'envers
      best = {x: (x0 + xe) / 2, y: (y0 + ye) / 2, a, len}; }
  }
  return best;
}

/** Écrit les noms d'une vue (à appeler sous le découpage de la carte) ; marker : repère à laisser dégagé */
export function drawMapLabels(ctx: Ctx, r: Rect, view: MapView, labels: readonly MapLabel[] | null | undefined) {
  const o = doc.style.mapLabels; if (!labels?.length || !o || !(o.quarters || o.water || o.streets)) return;
  const U = r.w / REF_W * o.size, c = doc.style.colors, placed: Box[] = [];
  /** Couleur passée par le tirage de la carte (#187, lot 10) : le détourage et l'encre des noms suivent le fond retaillé */
  const tone = doc.style.print || 'none', tc = (h: string) => { if (tone === 'none') return h;
    const d = new Uint8ClampedArray([1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).concat(255));
    printTone({width: 1, height: 1, data: d} as ImageData, tone, c); return '#' + [d[0]!, d[1]!, d[2]!].map(v => v.toString(16).padStart(2, '0')).join(''); };
  const halo = tc(c.land), ink = {place: tc(c.text), water: tc(fxInk(c.water, 0.6)), street: tc(fxInk(c.roadMinor, 0.25))};
  const m = project(view.marker.lat, view.marker.lon, r, view); placed.push({x: m.x, y: m.y, w: 34 * U, h: 34 * U, a: 0});   // repère dégagé
  const on = {place: o.quarters, water: o.water, street: o.streets}, order: LabelKind[] = ['place', 'water', 'street'];
  const pool = labels.filter(l => on[l.k]).sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k) || a.rank - b.rank);
  const done = new Set<string>(), count = {place: 0, water: 0, street: 0};
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for (const l of pool) {
    const key = l.k + '|' + l.name; if (done.has(key) || count[l.k] >= LABEL_MAX[l.k]) continue;
    const sizes = LABEL_SIZE[l.k], size = sizes[Math.min(l.rank, sizes.length - 1)]! * U;
    const text = l.k === 'place' && l.rank <= 1 ? l.name.toUpperCase() : l.name;
    ctx.font = fontStr(size, {key: 'subtitle', italic: l.k === 'water'});
    const sp = l.k === 'place' && l.rank <= 1 ? size * 0.12 : 0;
    (ctx as CanvasRenderingContext2D).letterSpacing = sp + 'px';
    const w = ctx.measureText(text).width + 2 * size * 0.15, h = size * 1.25;
    let at: {x: number; y: number; a: number} | null = null;
    if (l.pts.length === 1) { const p = project(l.pts[0]![1], l.pts[0]![0], r, view);
      if (p.x - w / 2 > r.x && p.x + w / 2 < r.x + r.w && p.y - h / 2 > r.y && p.y + h / 2 < r.y + r.h) at = {x: p.x, y: p.y, a: 0}; }
    else at = alongLine(visibleRuns(l.pts, r, view), w);
    if (!at) continue;
    const box = {...at, w, h}; if (placed.some(b => overlap(b, box))) continue;
    placed.push(box); done.add(key); count[l.k]++;
    ctx.save(); ctx.translate(at.x, at.y); ctx.rotate(at.a);
    ctx.strokeStyle = halo; ctx.lineWidth = Math.max(1, size * 0.28); ctx.strokeText(text, 0, 0);   // détourage à la couleur de la terre
    ctx.fillStyle = ink[l.k]; ctx.fillText(text, 0, 0);
    ctx.restore();
  }
  (ctx as CanvasRenderingContext2D).letterSpacing = '0px';
  ctx.restore();
}
