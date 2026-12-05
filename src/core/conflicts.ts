/* City Map Studio — Réglages activés mais empêchés par un autre choix (Horizon 5, lot 1, #166 ; décision D9).
 * Calcul pur, testé sous Node (tests/node/conflicts.test.ts) : une seule source pour les notes « Sans effet… » du panneau
 * (src/ui/step-look.tsx), les badges des sections repliées et des étapes (src/ui/conflict-badges.tsx) et la palette de commandes.
 * Un conflit ne naît que d'un réglage ACTIVÉ : un réglage simplement disponible n'en produit jamais. */
import {lum} from './color.js';
import type {PosterDoc} from './doc/schema.js';

/** « off » : sans effet ; « faint » : peu visible (la lueur sur un papier clair) */
export type ConflictLevel = 'off' | 'faint';
/** Correction proposée : écrire un champ, ou une commande de l'interface (« themes:dark » : montrer les thèmes sombres) */
export type ConflictFix = {label: string; field: string; value: unknown} | {label: string; cmd: string};
export interface Conflict {
  /** Identifiant du réglage en cause dans le registre (src/content/settings.ts) */
  id: string;
  /** Section du registre qui le contient */
  section: string;
  /** Champ du document du réglage (= data-k de l'élément du panneau) : cible du badge */
  field: string;
  level: ConflictLevel;
  message: string;
  fix: ConflictFix;
}

type ConflictInput = Pick<PosterDoc, 'kind'> & {style: Pick<PosterDoc['style'], 'effects' | 'layers' | 'colors'>};

/** Seuil de luminance au-delà duquel un papier est clair (la lueur y est peu visible) */
export const LIGHT_PAPER = 0.3;

/** Conflits du document, dans l'ordre du panneau. Les effets de tracé n'existent qu'avec une carte : aucun conflit sur une affiche illustrée. */
export function conflicts(doc: ConflictInput): Conflict[] {
  if (doc.kind === 'illustration') return [];
  const {effects: fx, layers: ly, colors} = doc.style, out: Conflict[] = [];
  const showBuildings = {label: 'Afficher les bâtiments', field: 'style.layers.buildings', value: true};
  if (fx.outline && !ly.buildings)
    out.push({id: 'look.effects.outline', field: 'style.effects.outline', section: 'look.effects', level: 'off', message: 'Sans effet : le calque « Bâtiments » est masqué.', fix: showBuildings});
  if (fx.glow && lum(colors.paper) >= LIGHT_PAPER)
    out.push({id: 'look.effects.glow', field: 'style.effects.glow', section: 'look.effects', level: 'faint', message: 'Peu visible sur ce fond clair : la lueur est pensée pour les thèmes sombres.', fix: {label: 'Voir les thèmes sombres', cmd: 'themes:dark'}});
  if (fx.watercolor && (fx.waterOutline || fx.hatch || fx.riso) && (!ly.parks || fx.parkOutline || fx.parkHatch))
    out.push({id: 'look.effects.watercolor', field: 'style.effects.watercolor', section: 'look.effects', level: 'off', message: "Sans effet : l'aquarelle peint l'eau et les parcs en aplat, et ni l'un ni l'autre ne l'est ici.", fix: {label: fx.riso ? 'Retirer le riso' : "Peindre l'eau en aplat", field: fx.waterOutline ? 'style.effects.waterOutline' : fx.hatch ? 'style.effects.hatch' : 'style.effects.riso', value: false}});
  if (fx.shadows && !ly.buildings)
    out.push({id: 'look.effects.shadows', field: 'style.effects.shadows', section: 'look.effects', level: 'off', message: 'Sans effet : le calque « Bâtiments » est masqué.', fix: showBuildings});
  if (fx.dots && !ly.buildings)
    out.push({id: 'look.effects.dots', field: 'style.effects.dots', section: 'look.effects', level: 'off', message: 'Sans effet : le calque « Bâtiments » est masqué.', fix: showBuildings});
  else if (fx.dots && fx.outline)
    out.push({id: 'look.effects.dots', field: 'style.effects.dots', section: 'look.effects', level: 'off', message: "Sans effet avec « Bâtiments en contour », qui l'emporte.", fix: {label: 'Retirer le contour', field: 'style.effects.outline', value: false}});
  if (fx.hatch && fx.waterOutline)
    out.push({id: 'look.effects.hatch', field: 'style.effects.hatch', section: 'look.effects', level: 'off', message: "Sans effet avec l'eau en contour, qui l'emporte.", fix: {label: "Remplir l'eau", field: 'style.effects.waterOutline', value: false}});
  if (fx.parkOutline && !ly.parks)
    out.push({id: 'look.effects.parkOutline', field: 'style.effects.parkOutline', section: 'look.effects', level: 'off', message: 'Sans effet : le calque « Parcs et espaces verts » est masqué.', fix: {label: 'Afficher les parcs', field: 'style.layers.parks', value: true}});
  else if (fx.parkHatch && fx.parkOutline)
    out.push({id: 'look.effects.parkHatch', field: 'style.effects.parkHatch', section: 'look.effects', level: 'off', message: 'Sans effet avec les parcs en contour, qui l\'emporte.', fix: {label: 'Remplir les parcs', field: 'style.effects.parkOutline', value: false}});
  if (fx.parkHatch && !ly.parks)
    out.push({id: 'look.effects.parkHatch', field: 'style.effects.parkHatch', section: 'look.effects', level: 'off', message: 'Sans effet : le calque « Parcs et espaces verts » est masqué.', fix: {label: 'Afficher les parcs', field: 'style.layers.parks', value: true}});
  return out;
}

/** Libellé accessible d'un badge : « Effets, 1 réglage sans effet », « Effets, 2 réglages sans effet ou peu visibles » */
export function badgeLabel(section: string, list: Conflict[]): string {
  const n = list.length, off = list.filter(c => c.level === 'off').length;
  const what = off === n ? (n > 1 ? 'réglages sans effet' : 'réglage sans effet') : off === 0 ? (n > 1 ? 'réglages peu visibles' : 'réglage peu visible') : 'réglages sans effet ou peu visibles';
  return `${section}, ${n} ${what}`;
}
