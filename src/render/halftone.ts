/* City Map Studio — Trame en demi-teinte (#187, lot 6). La carte se dissout en points d'imprimerie : une trame à 45° de points à la couleur
 * du papier, posée sur la carte, dont les points grossissent jusqu'à se rejoindre (papier plein) vers les bords du cadre, ou en s'éloignant
 * du repère. Surcouche de la passe « over » (comme le halo du souvenir) : même dessin avec les deux moteurs, à l'aperçu et à l'export.
 * La progression (fonction pure) est séparée du tracé pour les tests. */
import {REF_W} from '../content/config.js';
import {project, type Rect} from '../core/geo/geo.js';
import {doc} from '../core/scene.js';
import type {Ctx, MapView} from './poster-types.js';

/** Pas de la trame (px pour un cadre de 800 px, × la taille réglée) ; rayon d'un point plein (× le pas : les points se rejoignent) */
export const HT_CELL = 7, HT_FULL = Math.SQRT1_2 + 0.02;
type Opts = {from: string; size: number; reach: number};

/** Progression de la dissolution en (x, y) : 0 = carte intacte, 1 = papier plein */
export function halftoneAt(x: number, y: number, r: Rect, o: Opts, marker?: {x: number; y: number}): number {
  const band = Math.max(1, o.reach / 100 * Math.min(r.w, r.h));
  let t: number;
  if (o.from === 'marker' && marker) {
    const clear = o.reach / 100 * r.w * 0.8, d = Math.hypot(x - marker.x, y - marker.y);
    t = (d - clear) / (band * 1.6);
  } else {
    const d = Math.min(x - r.x, r.x + r.w - x, y - r.y, r.y + r.h - y);
    t = 1 - d / band;
  }
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);   // adouci aux deux bouts
}
/** Pas de la trame (px) pour un cadre de largeur w */
export const halftoneCell = (w: number, size: number) => Math.max(2, HT_CELL * size * w / REF_W);

/** Trame posée sur la carte d'une vue (à appeler sous le découpage de la carte) */
export function drawHalftone(ctx: Ctx, r: Rect, view: MapView) {
  const o = doc.style.halftone || {from: 'edges', size: 1, reach: 30}, cell = halftoneCell(r.w, o.size), R = cell * HT_FULL;
  const m = o.from === 'marker' ? project(view.marker.lat, view.marker.lon, r, view) : undefined;
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2, half = Math.hypot(r.w, r.h) / 2 + cell, n = Math.ceil(half / cell), k = Math.SQRT1_2;
  ctx.save(); ctx.fillStyle = doc.style.colors.paper; ctx.beginPath();
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {   // grille tournée de 45° autour du centre du cadre
    const x = cx + (i - j) * cell * k, y = cy + (i + j) * cell * k;
    if (x < r.x - R || x > r.x + r.w + R || y < r.y - R || y > r.y + r.h + R) continue;
    const t = halftoneAt(Math.min(Math.max(x, r.x), r.x + r.w), Math.min(Math.max(y, r.y), r.y + r.h), r, o, m);
    if (t <= 0.02) continue;
    ctx.moveTo(x + R * t, y); ctx.arc(x, y, R * t, 0, 2 * Math.PI);
  }
  ctx.fill(); ctx.restore();
}
