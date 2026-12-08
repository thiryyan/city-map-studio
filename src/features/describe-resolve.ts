/* City Map Studio — « Décrire en mots » : recherche des lieux nommés par l'IA, au moment d'adopter (jamais avant).
 * L'IA ne donne que des noms ; ici on les cherche un à un sur Nominatim (src/services/geocoder.ts : une requête à la fois, 1,1 s d'écart, cache),
 * après l'accord réseau, avec une préférence pour les résultats proches du centre de l'affiche. Rien n'est posé ici : on rend les ajouts prêts
 * (zones, annotations, itinéraire) et les lieux introuvables ; l'adoption les pose tous en une seule étape d'historique. */
import type {PosterDoc} from '../core/doc/schema.js';
import {ui} from '../core/doc/state.js';
import {unproject} from '../core/geo/geo.js';
import {geocoder} from '../services/geocoder.js';
import {POSITIONS, POS_LABEL, MARKER, isSpecial, lookupsOf, type Additions} from './describe-adds.js';
import {NOTES_MAX, ZONES_MAX} from '../content/enums.js';
import type {AddedItems} from './variants.js';

export interface Resolved {
  items: AddedItems;
  /** Lieux introuvables, ou ajouts qui en dépendent et sont laissés de côté : une phrase chacun */
  missed: string[];
  /** Point où recentrer la carte après l'adoption (milieu de l'itinéraire, sinon de la première zone ou annotation), null s'il n'y a rien */
  focus: {lat: number; lon: number} | null;
  /** Nombre d'ajouts prêts */
  count: number;
}
type Pt = {lat: number; lon: number};

/** Cherche tous les lieux de `adds` ; `progress(i, n, nom)` à chaque recherche ; `shouldStop` pour interrompre. Une erreur réseau (TIMEOUT, RATE_LIMITED…) remonte telle quelle */
export async function resolveAdditions(adds: Additions, doc: PosterDoc, progress?: (i: number, n: number, name: string) => void, shouldStop?: () => boolean): Promise<Resolved> {
  const {lat, lon} = doc.places.center;
  const points = new Map<string, Pt | null>(), outlines = new Map<string, {pts: [number, number][]; name: string} | null>();
  const key = (s: string) => s.toLowerCase();
  // Noms qui demandent un contour (zones) ou un point (le reste) : une zone a besoin du contour, un point suffit aux autres
  const zoneNames = new Set(adds.zones.map(z => key(z.place)));
  const names = lookupsOf(adds);
  let i = 0;
  for (const n of names) {
    if (shouldStop?.()) throw Object.assign(new Error('interrompu'), {code: 'ABORTED'}) as CmsError;
    progress?.(++i, names.length, n);
    if (zoneNames.has(key(n))) { const o = await geocoder.outline(n); outlines.set(key(n), o ? {pts: o.pts, name: o.name} : null); }
    if (!zoneNames.has(key(n)) || adds.route?.steps.some(s => key(s) === key(n)) || adds.notes.some(a => a.kind === 'word' ? key(a.near) === key(n) : key(a.from) === key(n) || key(a.to) === key(n))) {
      // plusieurs résultats : le premier à moins d'un demi-degré du centre de l'affiche (préférence de proximité), sinon le premier
      const r = await geocoder.search(n), f = r.find(x => Math.abs(x.lat - lat) < 0.5 && Math.abs(x.lon - lon) < 0.5) ?? r[0]; points.set(key(n), f ? {lat: f.lat, lon: f.lon} : null);
    }
  }
  const missed: string[] = [], items: AddedItems = {};
  let count = 0;
  // Emplacements : un point de la grille 3 × 3 du cadre de la carte, converti d'après le cadrage d'aujourd'hui (rotation et perspective comprises)
  const f = ui.slotCss.w > 0 ? {x: 0, y: 0, w: ui.slotCss.w, h: ui.slotCss.h} : {x: 0, y: 0, w: 300, h: 424};
  const at = (fx: number, fy: number): Pt => unproject(f.x + fx * f.w, f.y + fy * f.h, f, doc.places);
  const pt = (n: string): Pt | null => n === MARKER ? {lat: doc.places.marker.lat, lon: doc.places.marker.lon} : n in POSITIONS ? at(...POSITIONS[n]!) : points.get(key(n)) ?? null;

  if (adds.route) {
    const found = adds.route.steps.map(s => ({s, p: pt(s)}));
    for (const f of found) if (!f.p) missed.push(`Itinéraire : « ${f.s} » introuvable, étape laissée de côté`);
    const ok = found.filter((f): f is {s: string; p: Pt} => !!f.p);
    if (ok.length >= 2) {
      items.route = {name: adds.route.name, pts: ok.map(f => [f.p.lat, f.p.lon] as [number, number]), show: true, mode: 'gpx', smooth: false, wpts: ok.map(f => ({lat: f.p.lat, lon: f.p.lon, name: f.s.slice(0, 80)}))};
      count++;
    } else missed.push('Itinéraire : moins de deux étapes trouvées, itinéraire non ajouté');
  }
  if (adds.zones.length) {
    const zones: NonNullable<AddedItems['zones']> = [];
    for (const z of adds.zones) {
      const sp = isSpecial(z.place) ? POSITIONS[z.place] : null;
      // Zone sur un emplacement : une ellipse d'environ un tiers du cadre, centrée sur la case
      const o = sp ? {name: '', pts: Array.from({length: 16}, (_, k) => { const t = k / 16 * 2 * Math.PI, p = at(sp[0] + 0.16 * Math.cos(t), sp[1] + 0.16 * f.w / f.h * Math.sin(t)); return [p.lat, p.lon] as [number, number]; })} : outlines.get(key(z.place));
      if (!o) { missed.push(`Zone « ${z.name || z.place} » : aucun contour trouvé pour « ${z.place} » (essayez « Quartier, Ville »), non ajoutée`); continue; }
      const zone: NonNullable<AddedItems['zones']>[number] = {pts: o.pts, name: z.name || o.name || (sp ? 'Zone ' + POS_LABEL[z.place] : z.place)};
      if (z.treatment) zone.treatment = z.treatment;
      if (z.color) zone.color = z.color;
      zones.push(zone); count++;
    }
    if (zones.length) items.zones = zones;
  }
  if (adds.notes.length) {
    const notes: NonNullable<AddedItems['notes']> = [];
    for (const n of adds.notes) {
      if (n.kind === 'word') {
        const p = pt(n.near);
        if (!p) { missed.push(`Mot « ${n.text} » : « ${n.near} » introuvable, non ajouté`); continue; }
        notes.push({kind: 'word', a: {lat: p.lat, lon: p.lon}, text: n.text, ...(n.color ? {color: n.color} : {})}); count++;
      } else {
        const a = pt(n.from), b = pt(n.to);
        if (!a || !b) { missed.push(`Flèche ${n.from} → ${n.to} : « ${!a ? n.from : n.to} » introuvable, non ajoutée`); continue; }
        notes.push({kind: 'arrow', a: {lat: a.lat, lon: a.lon}, b: {lat: b.lat, lon: b.lon}, text: '', ...(n.color ? {color: n.color} : {})}); count++;
      }
    }
    if (notes.length) items.notes = notes;
  }
  // Recentrage : sur ce qui vient d'être ajouté (le milieu de la boîte englobante), seulement si des lieux ont été cherchés (des emplacements seuls ne bougent pas la carte)
  const all: [number, number][] = [...(items.route?.pts ?? []), ...(items.zones ?? []).flatMap(z => z.pts), ...(items.notes ?? []).flatMap(n => n.b ? [[n.a.lat, n.a.lon], [n.b.lat, n.b.lon]] as [number, number][] : [[n.a.lat, n.a.lon]] as [number, number][])];
  let focus: Resolved['focus'] = null;
  if (all.length && names.length) { const la = all.map(p => p[0]), lo = all.map(p => p[1]); focus = {lat: (Math.min(...la) + Math.max(...la)) / 2, lon: (Math.min(...lo) + Math.max(...lo)) / 2}; }
  return {items, missed, focus, count};
}

/** Pose les ajouts résolus dans `places` (dans un `update`) : l'itinéraire remplace l'actuel ; zones et annotations s'ajoutent, dans les plafonds */
export function applyAdds(pl: PosterDoc['places'], a: AddedItems): void {
  const cp = <T>(x: T): T => JSON.parse(JSON.stringify(x));
  if (a.route) pl.route = cp(a.route);
  if (a.zones) pl.zones = [...pl.zones, ...cp(a.zones)].slice(0, ZONES_MAX);
  if (a.notes) pl.notes = [...pl.notes, ...cp(a.notes)].slice(0, NOTES_MAX);
}
