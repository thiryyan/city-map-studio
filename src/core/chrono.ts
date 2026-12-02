/* City Map Studio — Chronologie (Horizon 4, lot 4, #152) : fonctions pures sur la liste des lieux (cadrage, ordre).
 * Testées sous Node (tests/node/chrono.test.ts) ; l'interface et l'historique sont dans src/features/places.ts. */
import {REF_W} from '../content/config.js';
import {clamp, imerc, merc, type LatLon} from './geo/geo.js';

/** Un lieu de la liste, repère principal compris */
export interface ChronoPlace extends LatLon { label: string; date: string }

/** Vue (centre, zoom) qui cadre tous les lieux dans l'emplacement de carte `slot` (marge de 18 %), ou null s'il n'y a qu'un lieu.
 *  Même calcul que le cadrage d'un itinéraire ; zoom borné à 10–18, comme le réglage Zoom. */
export function fitPlacesView(main: LatLon, extras: readonly LatLon[], slot: {w: number; h: number}): {lat: number; lon: number; zoom: number} | null {
  if (!extras.length) return null;
  const pts = [main, ...extras];
  let y0 = 90, y1 = -90, x0 = 180, x1 = -180;
  for (const {lat, lon} of pts) { y0 = Math.min(y0, lat); y1 = Math.max(y1, lat); x0 = Math.min(x0, lon); x1 = Math.max(x1, lon); }
  const dl = Math.max(x1 - x0, 1e-6), dm = Math.max(merc(y1) - merc(y0), 1e-9);
  const zx = Math.log2(0.82 * 360 * REF_W / (512 * dl)), zy = Math.log2(0.82 * 2 * Math.PI * REF_W * (slot.h / slot.w) / (512 * dm));
  return {lat: imerc((merc(y0) + merc(y1)) / 2), lon: (x0 + x1) / 2, zoom: clamp(Math.min(zx, zy), 10, 18)};
}

/** Liste complète des lieux dans l'ordre d'affichage : le principal (n° 1), puis les lieux de plus */
export function swapPlaces(main: {marker: LatLon; label: string; date: string}, extras: readonly ChronoPlace[], a: number, b: number): ChronoPlace[] {
  const all: ChronoPlace[] = [{lat: main.marker.lat, lon: main.marker.lon, label: main.label, date: main.date}, ...extras.map(p => ({lat: p.lat, lon: p.lon, label: p.label, date: p.date}))];
  if (a < 0 || b < 0 || a >= all.length || b >= all.length || a === b) return all;
  [all[a], all[b]] = [all[b], all[a]];
  return all;
}

/** Une étape de la frise : numéro (rang dans la liste), date et nom du lieu, tels que saisis (espaces retirés) */
export interface FriezeStep { n: number; date: string; label: string }
/** Étapes de la frise : le lieu principal puis les lieux de plus, dans l'ordre de la liste. Un lieu sans nom ni date garde son rang (« Lieu n »)
 *  tant qu'il y a d'autres lieux : la frise reste alignée sur les pastilles de la carte. Aucune étape s'il n'y a qu'un lieu. */
export function friezeSteps(main: {label: string; date: string}, extras: readonly {label: string; date: string}[]): FriezeStep[] {
  if (!extras.length) return [];
  return [main, ...extras].map((p, i) => ({n: i + 1, date: (p.date || '').trim(), label: (p.label || '').trim() || `Lieu ${i + 1}`}));
}

/** Texte tronqué par « … » pour tenir : `fits(texte)` dit si un texte tient ; renvoie le texte entier, ou le plus long début qui tient avec « … » (« … » seul au pire) */
export function clipToFit(t: string, fits: (s: string) => boolean): string {
  if (fits(t)) return t;
  const chars = [...t];
  for (let n = chars.length - 1; n > 0; n--) { const s = chars.slice(0, n).join('').trimEnd() + '…'; if (fits(s)) return s; }
  return '…';
}
