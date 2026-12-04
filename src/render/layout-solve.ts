/* City Map Studio — Interpréteur de gabarits (#140) : évalue les zones d'une orientation (ou d'une composition) dans l'ordre écrit.
 * Pur : ne lit ni le document ni la mesure des textes ; la hauteur que demande la dédicace sur deux lignes (`ex`) est fournie par l'appelant. */
import type {OrientDef, ZoneDef, ZoneVal} from '../content/layouts/types.js';
import {evaluate, type Scope} from './layout-expr.js';

export interface Env {
  W: number; H: number; U: number; m: number; land: boolean;
  /** Réglages lus par les expressions des compositions : `shape`, `vshape`, `pos`, `split`, `sz` (taille), `px`, `py`, `cut` (positions ; -1 : celle de la composition), `swap` */
  params?: Record<string, string | number | undefined>;
}
/** Hauteur demandée par la dédicace, selon `ex` du bloc : appelée une fois, à la première lecture de `ex` */
export type ExHooks = Partial<Record<'foot' | 'cart', (zones: Scope) => number>>;
/** Mots écrits tels quels dans une zone (`shape: 'circle'`) ; précédés de `=`, ils sont une expression */
const WORDS = ['shape', 'mode'];

const zoneOf = (z: ZoneDef, sc: Scope, out: Scope): Scope => {
  for (const [p, e] of Object.entries(z)) {
    out[p] = typeof e === 'boolean' ? e : typeof e === 'string' && WORDS.includes(p) ? (e[0] === '=' ? evaluate(e.slice(1), sc) : e) : evaluate(e, sc);
  }
  return out;
};
/** Zones d'un bloc, dans l'ordre écrit : `{map, text, sky, rects, …}` ; les variables restent dans la portée et ne sortent pas */
export function solve(block: Pick<OrientDef, 'zones'> & Partial<Pick<OrientDef, 'ex' | 'after'>>, env: Env, hooks: ExHooks = {}): Record<string, any> {
  const {W, H, U, m, land, params} = env, out: Record<string, any> = {};
  const sc: Scope = {W, H, U, m, land: land ? 1 : 0, ...params};
  const hook = block.ex && hooks[block.ex];
  if (hook) { let v: number | undefined; Object.defineProperty(sc, 'ex', {get: () => (v ??= hook(sc))}); }
  /** Pose une zone dans la sortie et la portée ; `aux.stamp` range la zone dans l'objet `aux` (zones de décor) */
  const put = (k: string, v: unknown) => { const seg = k.split('.'), last = seg.pop()!; let o = out; for (const x of seg) o = o[x] ??= {}; o[last] = v; sc[k.split('.')[0]] = out[k.split('.')[0]]; };
  for (const [k, v] of Object.entries(block.zones as Record<string, ZoneVal>)) {
    if (typeof v === 'string' || typeof v === 'number') sc[k] = evaluate(v, sc);   // variable
    else if (Array.isArray(v)) {   // liste : chaque élément voit les précédents (`rects.0.y`)
      const list: unknown[] = []; put(k, list);
      for (const e of v as readonly (ZoneDef | string | number)[]) list.push(typeof e === 'object' ? zoneOf(e, sc, {}) : evaluate(e, sc));
    } else if ('same' in (v as object)) put(k, sc[(v as {same: string}).same]);   // même objet, autre nom
    else { const z: Scope = {}; put(k, z); zoneOf(v as ZoneDef, sc, z); }
  }
  for (const [path, e] of Object.entries(block.after || {})) {
    const seg = path.split('.'), last = seg.pop()!; let o: Scope = sc; for (const s of seg) o = o[s];
    o[last] = evaluate(e, sc);
  }
  return out;
}
