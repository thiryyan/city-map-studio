/* City Map Studio — Ordre des lignes de texte (Textes, Plus de réglages), fonctions pures (extrait de core/doc/state.ts, #119).
 * doc.style.typography.lineOrder : null (ordre du gabarit) ou permutation de LINE_KEYS. Appliqué au cartouche des gabarits centrés et, dans
 * chaque bloc, aux mises en page des modes illustrés (titre et sous-titre ; dédicace, noms, date · coordonnées). */


import type {PosterDoc} from './doc/schema.js';
import {LINE_KEYS as LINE_KEYS_V2} from '../content/enums.js';
import {traitsOf} from '../content/layouts/index.js';
export const LINE_KEYS: readonly string[]=LINE_KEYS_V2;
/** Ordre valide (permutation complète de LINE_KEYS) ou null */
export const normLineOrder=(v: unknown): string[] | null=>Array.isArray(v) && v.length===LINE_KEYS.length && LINE_KEYS.every(k=>v.includes(k)) ? [...v] : null;
/** Clés triées selon l'ordre choisi (tri stable ; une clé hors de LINE_KEYS, comme la légende, reste en fin) ; sans ordre : inchangées */
export function sortLines(keys: string[], s: PosterDoc): string[] {
  const O=s.style.typography.lineOrder; if(!O) return keys;
  const r=(k: string)=>{ const i=(O as readonly string[]).indexOf(k); return i<0 ? 99 : i; };
  return keys.map((k,i)=>[k,i] as [string, number]).sort((a,b)=>r(a[0])-r(b[0]) || a[1]-b[1]).map(x=>x[0]);
}
/** Ordre affiché : celui choisi, sinon celui du gabarit (Polaroid : dédicace en tête ; modes illustrés : titre, puis bloc du bas) */
export function currentOrder(s: PosterDoc): string[] {
  if(s.style.typography.lineOrder) return [...s.style.typography.lineOrder];
  if(s.kind==='map' && traitsOf(s.style.layout).order) return [...traitsOf(s.style.layout).order!];
  if(s.kind!=='map') return ['title','subtitle','dedication','names','date','coords'];
  return [...LINE_KEYS];
}
