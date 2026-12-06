/* City Map Studio — Couleur en dégradé du repère vers le neutre (#187, lot 19). Une fonction de pixels appliquée à la carte déjà dessinée,
 * avant le tirage : autour du repère, la carte prend la teinte du repère (ses clairs et ses foncés gardés) ; en s'éloignant, elle passe
 * au gris neutre de même luminance. Rayon : celui du halo et du quartier en relief (style.focusRadius). Même rendu avec les deux moteurs, à
 * l'aperçu (canvas du moteur Fichier, copie de la carte GPU à chaque image) et à l'export (src/render/compose.ts, Worker compris). */
import {focusRadius, project} from '../core/geo/geo.js';
import {doc, ui} from '../core/scene.js';
import type {MapView} from './poster-types.js';
import {printTone} from './print-tone.js';

type RGB = [number, number, number];
const rgb = (h: string): RGB => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB;
/** Bornes du dégradé, en part du rayon : pleine teinte jusqu'à FADE_IN, neutre à partir de FADE_OUT ; part de la teinte au plus près */
export const FADE_IN = 0.8, FADE_OUT = 2.6, FADE_TINT = 0.72;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Teinte d'une luminance L (0 à 1) dans la couleur m : les foncés vers m assombrie, les clairs vers m éclaircie */
export function tintOf(L: number, m: RGB): RGB {
  return (L < 0.5 ? m.map(c => c * (0.3 + 1.4 * L)) : m.map(c => c + (255 - c) * (L - 0.5) * 1.7)).map(c => Math.min(255, c)) as RGB;
}
/** Dégradé du repère (cx, cy, px de l'image) vers le neutre, rayon R px ; en place */
export function markerFade(img: ImageData, cx: number, cy: number, R: number, marker: string): void {
  const {width: w, height: h, data: d} = img, m = rgb(marker), r0 = R * FADE_IN, r1 = R * FADE_OUT;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, r = d[i]!, g = d[i + 1]!, b = d[i + 2]!, L = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    const t = smooth(r0, r1, Math.hypot(x - cx, y - cy)), gray = L * 255, tc = tintOf(L, m), k = FADE_TINT * (1 - t);
    // près du repère : la couleur d'origine mêlée à la teinte ; loin : le gris de même luminance
    d[i] = Math.round((r + (tc[0] - r) * k) * (1 - t) + gray * t); d[i + 1] = Math.round((g + (tc[1] - g) * k) * (1 - t) + gray * t); d[i + 2] = Math.round((b + (tc[2] - b) * k) * (1 - t) + gray * t);
  }
}
export const fadeOn = () => !!doc.style.effects?.gradient;
/** La carte d'une vue a-t-elle un traitement de pixels (dégradé, tirage) ? */
export const mapFinishOn = (view?: MapView | null) => (!!view && fadeOn()) || (doc.style.print || 'none') !== 'none';
/** Traitements de pixels de la carte, dans l'ordre : dégradé du repère (si une vue est donnée), puis tirage. La zone (0, 0, w, h) du contexte
 *  est la carte de la vue entière ; level : allumage du néon (vidéo) */
export function finishMap(x: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, w: number, h: number, view?: MapView | null) {
  if (!mapFinishOn(view) || w < 1 || h < 1) return;
  const img = x.getImageData(0, 0, w, h), tone = doc.style.print || 'none';
  if (view && fadeOn()) { const q = project(view.marker.lat, view.marker.lon, {x: 0, y: 0, w, h}, view); markerFade(img, q.x, q.y, focusRadius(w), doc.style.colors.marker); }
  if (tone !== 'none') printTone(img, tone, doc.style.colors, ui.neonLevel ?? 1);
  x.putImageData(img, 0, 0);
}
