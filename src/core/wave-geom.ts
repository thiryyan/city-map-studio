/* City Map Studio — Onde sonore : géométrie en millimètres, pure (Horizon 5, lot 2, #167). Partagée par le rendu (src/render/poster-wave.ts) et par le panneau,
 * qui annonce par avance la réduction du nombre de barres. Les barres ne sont jamais plus fines que 0,3 mm à l'impression. */
import {effectiveN, MIN_BAR_MM} from './wave.js';

/** Part du pas occupée par une barre */
export const BAR_FILL = 0.6;
/** Hauteur d'une onde en barres ou en ligne, en part de sa largeur */
export const WAVE_ASPECT = 0.25;
/** Rayon intérieur du cercle, en part du rayon extérieur */
export const CIRCLE_INNER = 0.36;

/** Épaisseur (mm) d'une barre quand on en trace `n` dans un bloc de `sizeMm` : barres : pas × remplissage ; cercle : arc au rayon intérieur ; ligne : jamais contrainte */
export function waveThickMm(style: string, n: number, sizeMm: number): number {
  if (style === 'circle') return 2 * Math.PI * (sizeMm / 2 * CIRCLE_INNER) / n * BAR_FILL;
  if (style === 'line') return Infinity;
  return sizeMm / n * BAR_FILL;
}
/** Nombre de barres réellement tracées : `n` réduit si les barres seraient plus fines que 0,3 mm ; `reduced` : à signaler à l'utilisateur */
export const waveCount = (w: {style: string; n: number; size: number}): {n: number; reduced: boolean} => effectiveN(w.n, k => waveThickMm(w.style, k, w.size), MIN_BAR_MM);
