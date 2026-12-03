/* City Map Studio — Masques d'effet de la lumière (H5, #169, bloc A).
 * Un masque est l'affiche rendue en noir et blanc par le MÊME chemin de composition (composeInto, E3) : blanc ce qui porte
 * l'effet, noir le reste. Papier, texture, illustrations et images sont sautés. Mêmes emprises au pixel près que l'affiche.
 *   - « foil » (dorure) : tout ce que paint() peint en dégradé doré (textes, filets, repères) ;
 *   - « water » (eau) et « lights » (lumières de la ville : rues et bâtiments) : la carte, rendue par le moteur Fichier
 *     (drawVectors, mode masque) ou par MapLibre (style de masque, src/map/mask-style.ts) ; tout le reste est noir. */
import type {Ctx} from './poster-types.js';

export type MaskKind = 'foil' | 'water' | 'lights';
/** Valeur sentinelle de « blanc : cet élément porte l'effet » ; toute autre peinture est ramenée au noir par maskedCtx */
export const MASK_ON = 'rgb(255, 255, 255)';
/** Masque en cours de rendu (propre au fil d'exécution : page ou Worker) */
export let maskKind: MaskKind | null = null;
export const setMaskKind = (k: MaskKind | null) => { maskKind = k; };

const PAINT_PROPS = new Set(['fillStyle', 'strokeStyle']);
/** Contexte « masque » : tout ce qui est peint est noir, sauf la sentinelle MASK_ON (blanc) ; les images sont ignorées (le masque
 *  de la carte est dessiné à part, sur le contexte réel). État, tracés et découpes sont ceux du contexte réel : mêmes emprises. */
export function maskedCtx(raw: Ctx): Ctx {
  return new Proxy(raw, {
    get(t, p) {
      if (p === 'drawImage') return () => {};
      const v = (t as any)[p];
      return typeof v === 'function' ? v.bind(t) : v;
    },
    set(t, p, v) {
      if (PAINT_PROPS.has(p as string)) v = v === MASK_ON ? '#fff' : '#000';
      else if (p === 'shadowColor') v = 'rgba(0,0,0,0)';
      (t as any)[p] = v;
      return true;
    },
  });
}
