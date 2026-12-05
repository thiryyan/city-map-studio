/* City Map Studio — Ombres portées des bâtiments (#187, lot 5). Pur : partagé par le moteur Fichier (src/render/vectors.ts), le moteur GPU
 * (buildStyle de src/map/engines.ts) et le panneau. L'ombre d'un bâtiment est son emprise balayée dans la direction de l'ombre, sur une
 * longueur égale à sa hauteur × la longueur réglée (soleil à 45° pour × 1). Les hauteurs sont regroupées par tranches, avec une hauteur
 * représentative chacune : les deux moteurs tracent les mêmes ombres (MapLibre ne sait pas décaler une surface selon un attribut ; une
 * couche par tranche et par pas du balayage). */

/** Tranches de hauteur, en mètres : [min, max), hauteur représentative */
export const SHADOW_BUCKETS: readonly (readonly [number, number, number])[] = [[0, 7, 5], [7, 14, 10], [14, 28, 20], [28, 56, 40], [56, Infinity, 70]];
/** Pas du balayage (copies décalées de l'emprise entre 0 et la longueur de l'ombre) */
export const SHADOW_STEPS = 8;
/** Hauteur d'un bâtiment sans hauteur ni nombre d'étages (m) ; hauteur d'un étage (m) */
export const DEFAULT_HEIGHT = 6, LEVEL_HEIGHT = 3;
/** Assombrissement de la terre pour la teinte de l'ombre */
export const SHADOW_SHADE = 0.28;
/** Circonférence terrestre à l'équateur (m), sphère de Web Mercator */
const EARTH = 40075016.686;

/** Hauteur d'un bâtiment OSM (m) : `height` (« 12 », « 12 m »), sinon `building:levels` × 3 m, sinon la valeur par défaut */
export function heightOf(t: Record<string, string | undefined>): number {
  const h = parseFloat(t.height ?? ''); if (Number.isFinite(h) && h > 0) return h;
  const l = parseFloat(t['building:levels'] ?? ''); if (Number.isFinite(l) && l > 0) return l * LEVEL_HEIGHT;
  return DEFAULT_HEIGHT;
}
/** Tranche d'une hauteur */
export const bucketOf = (h: number) => SHADOW_BUCKETS.findIndex(([a, b]) => h >= a && h < b);
/** Mètres → pixels à la latitude lat, pour une taille de monde S (px pour 360°) */
export const metersToPx = (m: number, S: number, lat: number) => m * S / (EARTH * Math.cos(lat * Math.PI / 180));
/** Décalage de bout d'ombre (px, carte nord en haut) d'un bâtiment de h mètres */
export function shadowVector(h: number, dir: number, length: number, S: number, lat: number): {dx: number; dy: number} {
  const d = metersToPx(h * length, S, lat), a = dir * Math.PI / 180;
  return {dx: d * Math.sin(a), dy: -d * Math.cos(a)};
}
const POINTS = ['le nord', 'le nord-est', "l'est", 'le sud-est', 'le sud', 'le sud-ouest', "l'ouest", 'le nord-ouest'];
/** « Ombres vers le sud-est » : point cardinal le plus proche de la direction */
export const shadowDirText = (dir: number) => 'vers ' + POINTS[Math.round(((dir % 360) + 360) % 360 / 45) % 8];
