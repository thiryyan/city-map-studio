/* City Map Studio — Réglages par calque (#187, lot 3) : traitement (aplat, hachures, pointillés, contour) et intensité de l'eau, des parcs,
 * des bâtiments et des voies ferrées. Pur : les deux moteurs (src/render/vectors.ts, buildStyle de src/map/engines.ts) et le panneau
 * (src/ui/step-look.tsx) en tirent la même lecture du document.
 * Les traitements restent écrits dans les effets (`style.effects`) : un traitement choisi pose ses effets et retire ceux qu'il remplace, si
 * bien que les ambiances, les variantes et « Décrire en mots » restent valables. L'intensité mélange la teinte du calque à celle de la terre
 * (une teinte opaque : aucun recouvrement plus sombre là où un cours d'eau tracé en ligne croise une surface d'eau). */
import {mix} from '../core/color.js';
import type {Colors} from '../content/config.js';
import {LAYER_TREATMENTS, TREATMENT_NAMES} from '../content/enums.js';

export type Layer = 'water' | 'parks' | 'buildings' | 'rail' | 'transit' | 'nature' | 'ferry';
/** Calques qui ont un traitement (aplat, hachures, pointillés, contour) */
export type PaintedLayer = 'water' | 'parks' | 'buildings';
export type Treatment = 'solid' | 'hatch' | 'dots' | 'outline';
type Fx = Partial<Record<string, boolean>>;

/** Traitements proposés par calque (dans l'ordre du panneau) et effets qui les portent */
export const TREATMENTS: Record<PaintedLayer, readonly Treatment[]> = LAYER_TREATMENTS;
const FX_OF: Record<PaintedLayer, Partial<Record<Treatment, string>>> = {
  water: {hatch: 'hatch', outline: 'waterOutline'}, parks: {hatch: 'parkHatch', outline: 'parkOutline'}, buildings: {dots: 'dots', outline: 'outline'},
};
export const TREATMENT_LABELS = TREATMENT_NAMES as Record<Treatment, string>;

/** Traitement en vigueur : le contour l'emporte sur le motif (règle déjà suivie par « Bâtiments en contour » et « pointillés ») */
export function treatmentOf(fx: Fx, layer: PaintedLayer): Treatment {
  const m = FX_OF[layer];
  if (m.outline && fx[m.outline]) return 'outline';
  for (const t of ['hatch', 'dots'] as const) if (m[t] && fx[m[t]!]) return t;
  return 'solid';
}
/** Effets à écrire pour choisir un traitement : le sien à vrai, ceux des autres traitements du calque à faux */
export function treatmentPatch(layer: PaintedLayer, t: Treatment): Record<string, boolean> {
  return Object.fromEntries(Object.entries(FX_OF[layer]).map(([k, e]) => [e!, k === t]));
}
/** Teinte d'un calque à son intensité (1 : la teinte même ; moins : mêlée à la terre) */
export const toned = (color: string, land: string, tone: number | undefined) => tone == null || tone >= 1 ? color : mix(land, color, tone);
/** Couleurs du tracé avec l'intensité de chaque calque appliquée (eau, parcs, bâtiments, voies ferrées) */
export function layerColors(c: Colors, tone: Partial<Record<Layer, number>> | undefined): Colors {
  if (!tone) return c;
  return {...c, water: toned(c.water, c.land, tone.water), park: toned(c.park, c.land, tone.parks), building: toned(c.building, c.land, tone.buildings), rail: toned(c.rail, c.land, tone.rail)};
}
/** Part de la teinte des parcs dans celle de la nature (zones humides, terres agricoles : #187, lot 4) : plus pâle que les parcs */
export const NATURE_MIX = 0.45;
/** Couleurs des calques sans teinte propre (#187, lot 4), intensité appliquée : métro et tramway à l'encre (ink) de la teinte des voies ferrées,
 *  nature à une teinte des parcs fondue dans la terre. Le ferry prend l'encre de l'eau (fxInk, tirée du thème) : voir ferryColor. */
export function extraColors(c: Colors, tone: Partial<Record<Layer, number>> | undefined, ink: (hex: string) => string = h => h) {
  return {transit: toned(ink(c.rail), c.land, tone?.transit), nature: toned(mix(c.land, c.park, NATURE_MIX), c.land, tone?.nature)};
}
