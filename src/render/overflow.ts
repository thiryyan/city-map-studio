/* City Map Studio — Débord du cadre (#187, lot 12) : l'eau continue au-delà du cadre de la carte, sur le passe-partout, et s'efface en
 * s'éloignant ; le repère peut dépasser du cadre. L'eau hors du cadre vient d'un rendu « masque d'eau » d'un cadre agrandi, à la même
 * échelle (moteur Fichier : vecteurs ; moteur GPU : carte hors écran) ; un seul tracé, sur la passe « over », sous les filets et les
 * textes : même rendu avec les deux moteurs, à l'aperçu et à l'export. */
import type {Rect} from '../core/geo/geo.js';
import {clipMap} from '../core/geo/geo.js';
import {createCanvas} from '../core/canvas.js';
import {doc} from '../core/scene.js';
import {toneHex} from './print-tone.js';
import {mapColors} from './night-city.js';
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

/** Distance (px) de chaque pixel du cadre agrandi à la forme de la carte : transformée en distance à deux passes (voisins à 1 et √2,
 *  à quelques % de la distance euclidienne), 0 dans la forme */
export function shapeDist(r: Rect, e: {x: number; y: number; w: number; h: number}): Float32Array {
  const m = createCanvas(e.w, e.h), x = m.getContext('2d') as CanvasRenderingContext2D, W = e.w, H = e.h, S = Math.SQRT2;
  x.translate(-e.x, -e.y); clipMap(x as unknown as Ctx, r); x.fillRect(e.x, e.y, e.w, e.h);
  const a = x.getImageData(0, 0, W, H).data, D = new Float32Array(W * H); m.width = m.height = 0;
  for (let i = 0; i < D.length; i++) D[i] = a[i * 4 + 3]! > 127 ? 0 : 1e9;
  for (let y = 0; y < H; y++) for (let i = y * W, xx = 0; xx < W; xx++, i++) { let v = D[i]!; if (!v) continue;
    if (xx > 0) v = Math.min(v, D[i - 1]! + 1);
    if (y > 0) { v = Math.min(v, D[i - W]! + 1); if (xx > 0) v = Math.min(v, D[i - W - 1]! + S); if (xx < W - 1) v = Math.min(v, D[i - W + 1]! + S); }
    D[i] = v; }
  for (let y = H - 1; y >= 0; y--) for (let i = y * W + W - 1, xx = W - 1; xx >= 0; xx--, i--) { let v = D[i]!; if (!v) continue;
    if (xx < W - 1) v = Math.min(v, D[i + 1]! + 1);
    if (y < H - 1) { v = Math.min(v, D[i + W]! + 1); if (xx < W - 1) v = Math.min(v, D[i + W + 1]! + S); if (xx > 0) v = Math.min(v, D[i + W - 1]! + S); }
    D[i] = v; }
  return D;
}
/** Eau hors du cadre d'une vue : src = eau du cadre agrandi (opaque sur transparent) ; à la couleur de l'eau (passée par le tirage),
 *  effacée en s'éloignant du cadre, retirée à l'intérieur de la découpe de la carte */
export function drawOverflow(ctx: Ctx, r: Rect, src: CanvasImageSource | null | undefined) {
  if (!src || !overflowOn()) return;
  const e = overflowExt(r), t = createCanvas(e.w, e.h), x = t.getContext('2d') as CanvasRenderingContext2D;
  x.drawImage(src, 0, 0, e.w, e.h);
  x.globalCompositeOperation = 'source-in'; x.fillStyle = toneHex(mapColors().water, doc.style.print || 'none', doc.style.colors); x.fillRect(0, 0, e.w, e.h);
  // effacement : alpha × (1 − distance à la forme de la carte / d), adouci ; distance à la forme réelle (cercle, cœur, arche : pas d'eau
  // pleine dans les coins du rectangle qui l'entoure)
  const img = x.getImageData(0, 0, e.w, e.h), p = img.data, D = shapeDist(r, e);
  for (let k = 0; k < D.length; k++) { const f = Math.max(0, 1 - D[k]! / e.d); if (f < 1) p[k * 4 + 3] = p[k * 4 + 3]! * f * f * (3 - 2 * f); }
  x.putImageData(img, 0, 0);
  x.globalCompositeOperation = 'destination-out'; x.translate(-e.x, -e.y); clipMap(x as unknown as Ctx, r); x.fillRect(e.x, e.y, e.w, e.h);   // dedans : la carte
  ctx.drawImage(t as CanvasImageSource, e.x, e.y); t.width = t.height = 0;
}
