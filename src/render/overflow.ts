/* City Map Studio — Débord du cadre (#187, lot 12) : l'eau continue au-delà du cadre de la carte, sur le passe-partout, et s'efface en
 * s'éloignant ; le repère peut dépasser du cadre. L'eau hors du cadre vient d'un rendu « masque d'eau » d'un cadre agrandi, à la même
 * échelle (moteur Fichier : vecteurs ; moteur GPU : carte hors écran) ; un seul tracé, sur la passe « over », sous les filets et les
 * textes : même rendu avec les deux moteurs, à l'aperçu et à l'export. */
import type {Rect} from '../core/geo/geo.js';
import {clipMap} from '../core/geo/geo.js';
import {createCanvas} from '../core/canvas.js';
import {doc} from '../core/scene.js';
import {toneHex} from './print-tone.js';
import {drawVectors} from './vectors.js';
import type {OsmData} from '../core/osm-types.js';
import type {Ctx, MapView} from './poster-types.js';

/** Débord demandé pour l'eau */
export const overflowOn = () => !!doc.style.overflow?.water;
/** Cadre agrandi du débord : d px de chaque côté (part de la largeur du cadre), en px entiers */
export function overflowExt(r: Rect) {
  const d = Math.max(1, Math.round((doc.style.overflow?.reach ?? 8) / 100 * r.w)), x = Math.floor(r.x) - d, y = Math.floor(r.y) - d;   // bords entiers qui contiennent le cadre (centre décalé de moins d'un demi-pixel)
  return {d, x, y, w: Math.ceil(r.x + r.w) + d - x, h: Math.ceil(r.y + r.h) + d - y};
}
/** Vue du cadre agrandi : même centre, même échelle (l'échelle suit la largeur du cadre × 2^zoom) */
export const overflowView = (view: MapView, r: Rect, w: number): MapView => ({...view, zoom: view.zoom - Math.log2(w / r.w)});
/** Eau du cadre agrandi, moteur Fichier : masque d'eau des vecteurs (blanc sur transparent) */
export function overflowFromVectors(osm: OsmData, r: Rect, view: MapView) {
  const e = overflowExt(r), cv = createCanvas(e.w, e.h);
  drawVectors(cv.getContext('2d') as unknown as Ctx, {x: 0, y: 0, w: e.w, h: e.h}, osm, overflowView(view, r, e.w), 'water'); return cv;
}
/** Masque blanc sur noir (moteur GPU) → eau opaque sur fond transparent, en place */
export function maskToAlpha<T extends HTMLCanvasElement | OffscreenCanvas>(cv: T): T {
  const x = cv.getContext('2d') as CanvasRenderingContext2D, img = x.getImageData(0, 0, cv.width, cv.height), d = img.data;
  for (let i = 0; i < d.length; i += 4) { d[i + 3] = d[i]!; d[i] = d[i + 1] = d[i + 2] = 255; }
  x.putImageData(img, 0, 0); return cv;
}

/** Eau hors du cadre d'une vue : src = eau du cadre agrandi (opaque sur transparent) ; à la couleur de l'eau (passée par le tirage),
 *  effacée en s'éloignant du cadre, retirée à l'intérieur de la découpe de la carte */
export function drawOverflow(ctx: Ctx, r: Rect, src: CanvasImageSource | null | undefined) {
  if (!src || !overflowOn()) return;
  const e = overflowExt(r), t = createCanvas(e.w, e.h), x = t.getContext('2d') as CanvasRenderingContext2D;
  x.drawImage(src, 0, 0, e.w, e.h);
  x.globalCompositeOperation = 'source-in'; x.fillStyle = toneHex(doc.style.colors.water, doc.style.print || 'none', doc.style.colors); x.fillRect(0, 0, e.w, e.h);
  // effacement : alpha × (1 − distance au cadre / d), adouci
  const img = x.getImageData(0, 0, e.w, e.h), p = img.data, x0 = r.x - e.x, y0 = r.y - e.y, x1 = x0 + r.w, y1 = y0 + r.h;
  for (let j = 0; j < e.h; j++) for (let i = 0; i < e.w; i++) {
    const dx = i < x0 ? x0 - i : i > x1 ? i - x1 : 0, dy = j < y0 ? y0 - j : j > y1 ? j - y1 : 0; if (!dx && !dy) continue;
    const f = Math.max(0, 1 - Math.hypot(dx, dy) / e.d), k = (j * e.w + i) * 4 + 3; p[k] = p[k]! * f * f * (3 - 2 * f);
  }
  x.putImageData(img, 0, 0);
  x.globalCompositeOperation = 'destination-out'; x.translate(-e.x, -e.y); clipMap(x as unknown as Ctx, r); x.fillRect(e.x, e.y, e.w, e.h);   // dedans : la carte
  ctx.drawImage(t as CanvasImageSource, e.x, e.y); t.width = t.height = 0;
}
