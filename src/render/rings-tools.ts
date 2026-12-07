/* City Map Studio — Outils des ondes de distance pour le panneau (chargés avec lui, à l'ouverture du pli) : onde coupée par le cadre,
 * saisie et écriture des distances personnalisées. */
import type {Rect} from '../core/geo/geo.js';
import type {MapView} from './poster-types.js';
import {metersPerPx} from './poster-ornaments.js';
import {ringLabel, ringSpecs, type RingsOpts} from './rings.js';

/** Rayon d'une onde en pixels, au repère (cadre `r`, vue `view`) */
const radiusPx = (m: number, view: MapView, r: Rect) => m / metersPerPx(view, r.w);
/** Vrai si la plus grande onde dépasse la demi-dimension la plus courte du cadre : elle est alors coupée par la carte */
export const ringsClipped = (r: Rect, view: MapView, o: RingsOpts) => { const s = ringSpecs(r, view, o); return !!s.length && radiusPx(s[s.length - 1]!.m, view, r) > Math.min(r.w, r.h) / 2; };
/** Distances saisies (« 300, 1 km, 2,5 km ») en mètres, sans doublon, de la plus proche à la plus lointaine, six au plus ; sans unité, un nombre
 *  inférieur à 20 est en km, sinon en m */
export function parseDistances(text: string): number[] {
  const out: number[] = [];
  for (const part of text.split(/[;\n]|(?<!\d),|,(?!\d)|\s+(?=\d)/)) {
    const m = /^\s*(\d+(?:[.,]\d+)?)\s*(km|m)?\s*$/i.exec(part); if (!m) continue;
    const x = parseFloat(m[1]!.replace(',', '.')), u = m[2]?.toLowerCase(), meters = Math.round(u === 'km' ? x * 1000 : u === 'm' ? x : x < 20 ? x * 1000 : x);
    if (meters >= 10 && meters <= 100000) out.push(meters);
  }
  return [...new Set(out)].sort((a, b) => a - b).slice(0, 6);
}
/** Distances saisies, écrites à la française : « 300 m, 1 km, 2,5 km » */
export const distancesText = (a: readonly number[]) => a.map(ringLabel).join(', ');
