/* City Map Studio — Briques communes des gabarits (#140) : fragments de données (texte, rien d'exécutable) que les fichiers
 * de src/content/layouts/ combinent. Chacun s'écrit tel quel dans le fichier du gabarit ; ils ne servent qu'à ne pas le répéter. */
import type {QrSlot, ZoneDef, ZoneVal} from './types.js';

/** Zone du cartouche : centrée, largeur de l'affiche moins les marges ; `z` ajoute ou remplace des propriétés */
export const text = (z: ZoneDef): ZoneDef => ({cx: 'W / 2', maxW: 'W - 2*m - 0.04*U', ...z});
/** Cartouche sous une zone (`map`, `rects.1`), à `gap` × U de son bord bas */
export const below = (zone: string, gap: number): ZoneDef => text({y0: `${zone}.y + ${zone}.h + ${gap}*U`, avail: 'H - text.y0 - 0.6*m - 0.01*U', mode: 'top'});
/** Colonne à droite du bord `edge` (paysage) : variables `cx0` (début) et `cw` (largeur) */
export const colVars = (edge: string): Record<string, ZoneVal> => ({cx0: `${edge} + 0.05*U`, cw: 'W - m - cx0'});
/** Colonne de texte à droite du bord `edge`, centrée verticalement : `cx0`, `cw` et le cartouche */
export const col = (edge: string): Record<string, ZoneVal> => ({...colVars(edge),
  text: {cx: 'cx0 + cw/2', maxW: 'cw', y0: 'm', avail: 'H - 2*m', mode: 'center', x: 'cx0', w: 'cw'}});
/** Carte à gauche sur 60 % de la largeur, hauteur de l'affiche moins les marges (paysage courant) */
export const side: ZoneDef = {x: 'm', y: 'm', w: 'W*0.6 - m', h: 'H - 2*m'};
/** Dédicace sur deux lignes dans le cartouche : la carte cède la hauteur de la deuxième ligne */
export const CART_FIX = {'map.h': 'map.h - ex', 'text.y0': 'text.y0 - ex', 'text.avail': 'text.avail + ex'} as const;

/** Emplacements du code QR (#141) : coins de la carte (`zone`), à 0,02 × U du bord. `q` et `qh` : largeur et hauteur du bloc du code (symbole, marge, légende), en pixels, fournies au calcul. */
export const qrCorners = (zone: string): QrSlot[] => {
  const x = (right: boolean) => right ? `${zone}.x + ${zone}.w - q - 0.02*U` : `${zone}.x + 0.02*U`, y = (bottom: boolean) => bottom ? `${zone}.y + ${zone}.h - qh - 0.02*U` : `${zone}.y + 0.02*U`;
  return [['br', 1, 1], ['bl', 0, 1], ['tr', 1, 0], ['tl', 0, 0]].map(([k, r, b]) => ({id: `map-${k}`, portrait: {x: x(!!r), y: y(!!b)}, landscape: {x: x(!!r), y: y(!!b)}}));
};
/** Emplacements d'une affiche sans carte au gabarit (modes illustrés) : coins de l'affiche, dans la marge `m` */
export const QR_PAGE: readonly QrSlot[] = [['br', 1, 1], ['bl', 0, 1], ['tr', 1, 0], ['tl', 0, 0]].map(([k, r, b]) => {
  const z = {x: r ? 'W - m - q' : 'm', y: b ? 'H - m - qh' : 'm'};
  return {id: `page-${k}`, portrait: z, landscape: z};
});
