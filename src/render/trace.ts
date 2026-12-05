/* City Map Studio — Hiérarchie du tracé (#187) : épaisseur par famille de voies, densité et bout du trait.
 * Pur (aucun accès au document) : les deux moteurs (src/render/vectors.ts pour le moteur Fichier, buildStyle de src/map/engines.ts
 * pour le moteur GPU) en tirent la même liste de voies, pour que l'aperçu et l'export restent identiques. Valeurs par défaut
 * (× 1, densité complète, bout arrondi) : le tracé d'avant, au pixel près. */
import {ROADS, type Colors} from '../content/config.js';

export type RoadGroup = 'major' | 'minor' | 'path';
export interface Trace { major: number; minor: number; path: number; density: string; cap: string }

/** Famille de chaque classe de voie (ROADS) : grands axes, rues, chemins */
export const ROAD_GROUP: Record<string, RoadGroup> = {
  motorway: 'major', trunk: 'major', primary: 'major', secondary: 'major',
  tertiary: 'minor', minor: 'minor', service: 'minor', path: 'path',
};
/** Classes retirées par chaque densité, de la plus fine à la plus large */
export const DENSITY_HIDES: Record<string, readonly string[]> = {
  full: [], streets: ['path'], main: ['path', 'service'], essential: ['path', 'service', 'minor'],
};
const DEFAULT: Trace = {major: 1, minor: 1, path: 1, density: 'full', cap: 'round'};

/** Voies tracées : [classe, largeur de base × facteur de sa famille, couleur], dans l'ordre de ROADS (des plus fines aux plus larges) */
export function tracedRoads(t: Partial<Trace> | undefined): [string, number, keyof Colors][] {
  const T = {...DEFAULT, ...t}, hides = DENSITY_HIDES[T.density] ?? [];
  return ROADS.filter(([cls]) => !hides.includes(cls)).map(([cls, w, col]) => [cls, w * T[ROAD_GROUP[cls] ?? 'minor'], col]);
}
/** Bout et jonction du trait : arrondi (rond/rond), carré (carré/angle vif), net (plat/biseau) */
export function capJoin(cap: string | undefined): {cap: CanvasLineCap; join: CanvasLineJoin} {
  return cap === 'square' ? {cap: 'square', join: 'miter'} : cap === 'butt' ? {cap: 'butt', join: 'bevel'} : {cap: 'round', join: 'round'};
}
