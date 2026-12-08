/* City Map Studio — « Décrire en mots » : ajouts demandés à l'IA (zones, annotations, itinéraire), lecture stricte de la clé « additions ».
 * L'IA ne donne que des NOMS de lieux, jamais de coordonnées : l'application les cherche (src/features/describe-resolve.ts, Nominatim, après
 * l'accord réseau) au moment d'adopter. Ici, fonctions pures : forme, longueurs, plafonds (zones, annotations, étapes, requêtes) ; chaque
 * élément refusé donne une phrase, sans rien corriger. Testé sous Node. */
import type {PosterDoc} from '../core/doc/schema.js';
import {NOTES_MAX, NOTE_COLORS, NOTE_COLOR_LABELS, NOTE_TEXT_MAX, ZONES_MAX, ZONE_COLORS, ZONE_COLOR_LABELS, ZONE_TREATMENTS} from '../content/enums.js';

/** Étapes d'un itinéraire (celles de la préparation d'un GPX avec une IA, src/features/route.ts), noms de lieux et requêtes au plus */
export const ADD_STEPS_MAX = 10, ADD_PLACE_MAX = 120, ADD_NAME_MAX = 80, ADD_LOOKUPS_MAX = 24;
export type ZoneTreatment = (typeof ZONE_TREATMENTS)[number]; export type ZoneColor = (typeof ZONE_COLORS)[number]; export type NoteColor = (typeof NOTE_COLORS)[number];
export interface ZoneAdd { place: string; name: string; treatment?: ZoneTreatment; color?: ZoneColor }
export type NoteAdd = {kind: 'word'; text: string; near: string; color?: NoteColor} | {kind: 'arrow'; from: string; to: string; color?: NoteColor};
export interface Additions { route: {name: string; steps: string[]} | null; zones: ZoneAdd[]; notes: NoteAdd[] }

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const CONTROL = /[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/;
const short = (x: unknown, n = 40) => String(typeof x === 'string' ? x : JSON.stringify(x) ?? '').slice(0, n);
/** Désigne le repère de l'affiche (aucune recherche) : « near » d'un mot, « from » ou « to » d'une flèche ; absent, un de ces champs vaut le repère */
export const MARKER = '@repere';
/** Emplacements dans le cadre de la carte (part de la largeur, part de la hauteur du centre de la case, d'une grille de 3 × 3) : « @haut-gauche »… ;
 *  indépendants du lieu, sans recherche ; convertis en latitudes et longitudes à l'adoption, d'après le cadrage du moment (describe-resolve.ts) */
export const POSITIONS: Record<string, readonly [number, number]> = {'@centre': [0.5, 0.5], '@haut': [0.5, 0.17], '@bas': [0.5, 0.83], '@gauche': [0.17, 0.5], '@droite': [0.83, 0.5],
  '@haut-gauche': [0.2, 0.17], '@haut-droite': [0.8, 0.17], '@bas-gauche': [0.2, 0.83], '@bas-droite': [0.8, 0.83]};
export const POS_LABEL: Record<string, string> = {'@centre': 'au centre', '@haut': 'en haut', '@bas': 'en bas', '@gauche': 'à gauche', '@droite': 'à droite',
  '@haut-gauche': 'en haut à gauche', '@haut-droite': 'en haut à droite', '@bas-gauche': 'en bas à gauche', '@bas-droite': 'en bas à droite'};
/** Mot-clé de lieu spécial (« @repere » ou emplacement) : pas de recherche réseau */
export const isSpecial = (s: string): boolean => s.startsWith('@');
/** Mot-clé écrit sans accent ni majuscule, tirets pour les espaces ; null s'il n'est ni le repère ni un emplacement connu */
const slotOf = (x: string): string | null => { const k = x.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s_]+/g, '-'); return k === MARKER || k in POSITIONS ? k : null; };
export const TREATMENT_WORDS: Record<ZoneTreatment, string> = {fill: 'aplat', hatch: 'hachures', outline: 'contour'};

/** Nom de lieu proposé : texte d'une ligne, 3 à ADD_PLACE_MAX caractères, sans caractère de contrôle ; sinon la raison du refus */
function place(x: unknown, what: string): {ok: true; v: string} | {ok: false; why: string} {
  if (typeof x !== 'string') return {ok: false, why: `${what} : un nom de lieu était attendu, ignoré`};
  if (CONTROL.test(x)) return {ok: false, why: `${what} : caractères de contrôle, ignoré`};
  const t = x.replace(/\s+/g, ' ').trim();
  if (t.length < 3) return {ok: false, why: `${what} : nom de lieu trop court, ignoré`};
  if (t.length > ADD_PLACE_MAX) return {ok: false, why: `${what} : nom de lieu de plus de ${ADD_PLACE_MAX} caractères, ignoré`};
  if (/^[-+]?\d+([.,]\d+)?\s*[,;]\s*[-+]?\d+([.,]\d+)?$/.test(t)) return {ok: false, why: `${what} : des coordonnées ne sont pas permises (un nom de lieu est attendu), ignoré`};
  return {ok: true, v: t};
}
const zoneSlot = (x: string): string | null => { const k = slotOf(x); return k && k in POSITIONS ? k : null; };
/** Lieu d'une annotation : nom de lieu, « @repere » ou absent (le repère de l'affiche) */
function spot(x: unknown, what: string): ReturnType<typeof place> {
  if (x === undefined || x === null) return {ok: true, v: MARKER};
  if (typeof x === 'string' && x.trim().startsWith('@')) { const k = slotOf(x); return k ? {ok: true, v: k} : {ok: false, why: `${what} : emplacement « ${short(x)} » inconnu, ignoré`}; }
  return place(x, what);
}
/** Valeur d'une liste (traitement, couleur) : absente → undefined ; inconnue → undefined et une phrase */
function pick<T extends string>(x: unknown, list: readonly T[], what: string, ignored: string[]): T | undefined {
  if (x === undefined) return undefined;
  if (typeof x === 'string' && (list as readonly string[]).includes(x)) return x as T;
  ignored.push(`${what} « ${short(x)} » : valeur inconnue, ignorée (le réglage commun s'applique)`); return undefined;
}

/** Lit « additions » d'une proposition pour l'affiche `doc` : null s'il n'y a rien d'applicable ; `ignored` reçoit une phrase par refus */
export function readAdditions(raw: unknown, doc: PosterDoc, ignored: string[]): Additions | null {
  if (raw === undefined || raw === null) return null;
  if (!isObj(raw)) { ignored.push('additions : un objet était attendu, ignoré'); return null; }
  if (doc.kind === 'illustration') { ignored.push('additions : sans effet sur une illustration seule (pas de carte), ignoré'); return null; }
  for (const k of Object.keys(raw)) if (!['route', 'zones', 'notes'].includes(k)) ignored.push(`additions.${short(k, 30)} : ajout inconnu, ignoré`);
  const lookups = new Set<string>();
  /** Réserve la requête d'un nom ; faux si le plafond de requêtes est atteint */
  const take = (name: string) => { if (isSpecial(name)) return true; const k = name.toLowerCase(); if (lookups.has(k)) return true; if (lookups.size >= ADD_LOOKUPS_MAX) return false; lookups.add(k); return true; };
  const out: Additions = {route: null, zones: [], notes: []};

  const r = raw.route;
  if (r !== undefined && r !== null) {
    if (!isObj(r) || !Array.isArray(r.steps)) ignored.push('itinéraire : « steps » (liste de noms de lieux) était attendu, ignoré');
    else {
      const steps: string[] = [];
      for (const [i, s] of r.steps.entries()) {
        if (steps.length >= ADD_STEPS_MAX) { ignored.push(`itinéraire : ${ADD_STEPS_MAX} étapes au plus, ${r.steps.length - i} étape${r.steps.length - i > 1 ? 's' : ''} en trop ignorée${r.steps.length - i > 1 ? 's' : ''}`); break; }
        const p = place(s, `itinéraire, étape ${i + 1}`);
        if (!p.ok) { ignored.push(p.why); continue; }
        if (steps.length && steps[steps.length - 1]!.toLowerCase() === p.v.toLowerCase()) continue;   // deux fois la même étape de suite : une seule
        if (!take(p.v)) { ignored.push(`itinéraire, étape ${i + 1} : trop de lieux à chercher (${ADD_LOOKUPS_MAX} au plus), ignorée`); continue; }
        steps.push(p.v);
      }
      if (steps.length < 2) ignored.push('itinéraire : au moins deux étapes valides sont nécessaires, ignoré');
      else {
        const name = typeof r.name === 'string' && !CONTROL.test(r.name) ? r.name.replace(/\s+/g, ' ').trim().slice(0, ADD_NAME_MAX) : '';
        out.route = {name, steps};
      }
    }
  }

  const z = raw.zones;
  if (z !== undefined && z !== null) {
    if (!Array.isArray(z)) ignored.push('zones : une liste était attendue, ignorée');
    else {
      const free = Math.max(0, ZONES_MAX - (doc.places.zones || []).length);
      for (const [i, it] of z.entries()) {
        const w = `zone ${i + 1}`;
        if (out.zones.length >= free) { ignored.push(free ? `${w} : ${ZONES_MAX} zones au plus sur l'affiche, ignorée` : `${w} : l'affiche a déjà ${ZONES_MAX} zones, ignorée`); continue; }
        if (!isObj(it)) { ignored.push(`${w} : un objet était attendu, ignorée`); continue; }
        const p = typeof it.place === 'string' && it.place.trim().startsWith('@') ? (zoneSlot(it.place) ? {ok: true as const, v: zoneSlot(it.place)!} : {ok: false as const, why: `${w}, « place » : emplacement « ${short(it.place)} » inconnu (le repère n'est pas une zone), ignorée`}) : place(it.place, `${w}, « place »`);
        if (!p.ok) { ignored.push(p.why); continue; }
        if (!take(p.v)) { ignored.push(`${w} : trop de lieux à chercher (${ADD_LOOKUPS_MAX} au plus), ignorée`); continue; }
        const name = typeof it.name === 'string' && !CONTROL.test(it.name) ? it.name.replace(/\s+/g, ' ').trim().slice(0, ADD_NAME_MAX) : '';
        out.zones.push({place: p.v, name, treatment: pick(it.treatment, ZONE_TREATMENTS, `${w}, traitement`, ignored), color: pick(it.color, ZONE_COLORS, `${w}, couleur`, ignored)});
      }
    }
  }

  const n = raw.notes;
  if (n !== undefined && n !== null) {
    if (!Array.isArray(n)) ignored.push('annotations : une liste était attendue, ignorée');
    else {
      const free = Math.max(0, NOTES_MAX - (doc.places.notes || []).length);
      for (const [i, it] of n.entries()) {
        const w = `annotation ${i + 1}`;
        if (out.notes.length >= free) { ignored.push(free ? `${w} : ${NOTES_MAX} annotations au plus sur l'affiche, ignorée` : `${w} : l'affiche a déjà ${NOTES_MAX} annotations, ignorée`); continue; }
        if (!isObj(it)) { ignored.push(`${w} : un objet était attendu, ignorée`); continue; }
        const color = pick(it.color, NOTE_COLORS, `${w}, couleur`, ignored);
        if (it.kind === 'word') {
          const t = typeof it.text === 'string' ? it.text.replace(/\s+/g, ' ').trim() : '';
          if (!t || CONTROL.test(t)) { ignored.push(`${w} : texte du mot absent ou illisible, ignorée`); continue; }
          if (t.length > NOTE_TEXT_MAX) { ignored.push(`${w} : texte de ${t.length} caractères, ${NOTE_TEXT_MAX} au plus, ignorée`); continue; }
          const p = spot(it.near, `${w}, « near »`); if (!p.ok) { ignored.push(p.why); continue; }
          if (!take(p.v)) { ignored.push(`${w} : trop de lieux à chercher (${ADD_LOOKUPS_MAX} au plus), ignorée`); continue; }
          out.notes.push({kind: 'word', text: t, near: p.v, color});
        } else if (it.kind === 'arrow') {
          if (it.from === undefined && it.to === undefined) { ignored.push(`${w} : « from » et « to » absents (un nom de lieu, ou « ${MARKER} » pour le repère), ignorée`); continue; }
          const a = spot(it.from, `${w}, « from »`), b = spot(it.to, `${w}, « to »`);
          if (!a.ok || !b.ok) { ignored.push(!a.ok ? a.why : (b as {why: string}).why); continue; }
          if (a.v.toLowerCase() === b.v.toLowerCase()) { ignored.push(`${w} : départ et arrivée identiques, ignorée`); continue; }
          if (!take(a.v) || !take(b.v)) { ignored.push(`${w} : trop de lieux à chercher (${ADD_LOOKUPS_MAX} au plus), ignorée`); continue; }
          out.notes.push({kind: 'arrow', from: a.v, to: b.v, color});
        } else ignored.push(`${w} : genre « ${short(it.kind)} » inconnu (« word » ou « arrow »), ignorée`);
      }
    }
  }
  return out.route || out.zones.length || out.notes.length ? out : null;
}

/** Noms de lieux distincts à chercher, dans l'ordre d'utilisation (itinéraire, zones, annotations) */
export function lookupsOf(a: Additions): string[] {
  const seen = new Set<string>(), out: string[] = [];
  const add = (s: string) => { if (isSpecial(s)) return; const k = s.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(s); } };
  a.route?.steps.forEach(add); a.zones.forEach(z => add(z.place)); a.notes.forEach(n => n.kind === 'word' ? add(n.near) : (add(n.from), add(n.to)));
  return out;
}
/** « Ce qui va changer » : une ligne par ajout, avec ce qui sera cherché à l'adoption */
const spotName = (s: string): string => s === MARKER ? 'le repère' : isSpecial(s) ? POS_LABEL[s]!.replace(/^(en |au |à )/, '') : s;
export function addsLines(a: Additions, doc: PosterDoc): string[] {
  const L: string[] = [];
  if (a.route) L.push(`Itinéraire${a.route.name ? ` « ${a.route.name} »` : ''} : ${a.route.steps.join(' → ')} (${a.route.steps.length} étapes, reliées en ligne droite${doc.places.route ? " ; remplace l'itinéraire actuel" : ''})`);
  for (const z of a.zones) L.push(`Zone${isSpecial(z.place) ? (z.name ? ` « ${z.name} »` : '') + ' ' + POS_LABEL[z.place] : ` « ${z.name || z.place} » : ${z.place}`}${z.treatment ? `, ${TREATMENT_WORDS[z.treatment]}` : ''}${z.color ? `, ${ZONE_COLOR_LABELS[z.color]!.toLowerCase()}` : ''}`);
  for (const n of a.notes) L.push(n.kind === 'word' ? `Mot « ${n.text} » ${n.near === MARKER ? 'près du repère' : isSpecial(n.near) ? POS_LABEL[n.near] : 'près de ' + n.near}${n.color ? `, ${NOTE_COLOR_LABELS[n.color]!.toLowerCase()}` : ''}` : `Flèche : ${spotName(n.from)} → ${spotName(n.to)}${n.color ? `, ${NOTE_COLOR_LABELS[n.color]!.toLowerCase()}` : ''}`);
  const n = lookupsOf(a).length; if (L.length && n) L.push(`${n} lieu${n > 1 ? 'x' : ''} à chercher sur OpenStreetMap au moment d'adopter`);
  return L;
}
