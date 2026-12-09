/* City Map Studio — Cartes hors ligne (#203) : découpage d'une zone en fenêtres de lecture (module pur).
 * Une carte hors écran lit une fenêtre de 1 536 px (plus un bord de 64 px) au zoom 14 ; les fenêtres couvrent la zone sans trou. */
import {imerc, merc} from '../geo/geo.js';
import type {Bbox} from './tiles.js';

export const WIN = 1536, MAX_WIN = 36, WINDOW_ZOOM = 14;
export interface Win { lat: number; lon: number; w: number; h: number }
/** Fenêtres de lecture de la zone : centre et taille en px CSS (carte de 512 px par tuile) */
export function windows(b: Bbox): Win[] {
  const S = 512 * 2 ** WINDOW_ZOOM, x0 = (b.w + 180) / 360 * S, x1 = (b.e + 180) / 360 * S;
  const y0 = (Math.PI - merc(b.n)) / (2 * Math.PI) * S, y1 = (Math.PI - merc(b.s)) / (2 * Math.PI) * S;
  const nx = Math.max(1, Math.ceil((x1 - x0) / WIN)), ny = Math.max(1, Math.ceil((y1 - y0) / WIN)), out: Win[] = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const ax = x0 + i * (x1 - x0) / nx, bx = x0 + (i + 1) * (x1 - x0) / nx, ay = y0 + j * (y1 - y0) / ny, by = y0 + (j + 1) * (y1 - y0) / ny;
    out.push({lon: (ax + bx) / 2 / S * 360 - 180, lat: imerc(Math.PI - (ay + by) / 2 / S * 2 * Math.PI), w: Math.ceil(bx - ax) + 64, h: Math.ceil(by - ay) + 64});
  }
  return out;
}
/** Nombre de fenêtres nécessaires, ou 0 si la zone dépasse la limite */
export const windowCount = (b: Bbox): number => { const n = windows(b).length; return n > MAX_WIN ? 0 : n; };
